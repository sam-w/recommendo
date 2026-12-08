import type { Cookies } from "@sveltejs/kit";
import { isActionFailure } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { getHiddenServices, setServiceHidden } from "#lib/server/preferences.ts";
import { listRecommendations } from "#lib/server/recommendations.ts";
import {
  createTestContext,
  fakeCookies,
  insertUser,
  partialEvent,
  redirectLocation,
  signedInLocals,
} from "#lib/server/testing.ts";
import { actions, load } from "./+page.server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));

const ada = signedInLocals("user-a", "ada@example.com");

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada@example.com" });
});

function runLoad(locals: App.Locals, cookies: Cookies) {
  return load(partialEvent<Parameters<typeof load>[0]>({ locals, cookies }));
}

function submit(
  name: keyof typeof actions,
  locals: App.Locals,
  cookies: Cookies,
  fields: Record<string, string | Blob>,
) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  const url = new URL(`http://localhost/settings?/${name}`);
  const request = new Request(url, { method: "POST", body });
  return actions[name](
    partialEvent<Parameters<(typeof actions)[typeof name]>[0]>({ locals, cookies, request, url }),
  );
}

describe("load", () => {
  it("names the signed-in user's hidden services, by id for unmapped providers", async () => {
    await setServiceHidden(data, "user-a", "binge", true);
    await setServiceHidden(data, "user-a", "tmdb-2285", true);

    expect(await runLoad(ada, fakeCookies().cookies)).toEqual({
      signedIn: true,
      hiddenServices: [
        { id: "binge", name: "Binge" },
        { id: "tmdb-2285", name: "tmdb-2285" },
      ],
    });
  });

  it("reads a signed-out visitor's cookie", async () => {
    const { cookies } = fakeCookies({ "hidden-services": "stan" });

    expect(await runLoad({}, cookies)).toEqual({
      signedIn: false,
      hiddenServices: [{ id: "stan", name: "Stan" }],
    });
  });
});

describe("hide and unhide", () => {
  it("saves to the signed-in user's account", async () => {
    const { cookies } = fakeCookies();

    await submit("hide", ada, cookies, { service: "binge" });
    await submit("hide", ada, cookies, { service: "stan" });
    await submit("unhide", ada, cookies, { service: "binge" });

    expect(await getHiddenServices(data, "user-a")).toEqual(["stan"]);
  });

  it("saves to a cookie when signed out", async () => {
    const { jar, cookies } = fakeCookies();

    await submit("hide", {}, cookies, { service: "binge" });

    expect(jar.get("hidden-services")).toBe("binge");
  });

  it("sends the browser back to the list it was posted from", async () => {
    const { cookies } = fakeCookies();

    const location = await redirectLocation(() =>
      submit("hide", ada, cookies, { service: "binge", redirectTo: "/@bo?group=service" }),
    );

    expect(location).toBe("/@bo?group=service");
  });

  it.each(["https://evil.example/", "//evil.example/", "/\\evil.example/"])(
    "does not redirect off the site to %s",
    async (redirectTo) => {
      const { cookies } = fakeCookies();

      expect(await submit("hide", ada, cookies, { service: "binge", redirectTo })).toEqual({
        service: "binge",
        hidden: true,
      });
    },
  );

  it("rejects a malformed service id", async () => {
    const { cookies } = fakeCookies();

    const result = await submit("hide", ada, cookies, { service: "Not An Id" });

    expect(isActionFailure(result)).toBe(true);
    expect(await getHiddenServices(data, "user-a")).toEqual([]);
  });
});

describe("import", () => {
  const exportFile = (items: unknown[]) =>
    new File([JSON.stringify({ format: "recommendo-lists", version: 1, items })], "lists.json");
  const titles = (items: { title: string }[]) => items.map((item) => item.title);

  it("adds the file's items to the signed-in user's lists", async () => {
    const result = await submit("import", ada, fakeCookies().cookies, {
      file: exportFile([{ title: "Silo" }, { title: "Andor", consumedAt: "2026-02-01T00:00:00Z" }]),
    });

    expect(result).toEqual({ imported: { ok: true, added: 2, updated: 0 } });
    expect(titles(await listRecommendations(data, "user-a", { consumed: false }))).toEqual([
      "Silo",
    ]);
    expect(titles(await listRecommendations(data, "user-a", { consumed: true }))).toEqual([
      "Andor",
    ]);
  });

  it("fails without a file", async () => {
    expect(
      await submit("import", ada, fakeCookies().cookies, { file: "not a file" }),
    ).toMatchObject({ status: 400, data: { imported: { ok: false, reason: "unreadable" } } });
  });

  it("sends anonymous visitors to the landing page", async () => {
    const file = exportFile([{ title: "Silo" }]);
    expect(
      await redirectLocation(() => submit("import", {}, fakeCookies().cookies, { file })),
    ).toBe("/");
  });
});
