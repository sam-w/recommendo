import { isHttpError } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { setServiceHidden } from "#lib/server/preferences.ts";
import { setHandle } from "#lib/server/profiles.ts";
import { createRecommendation, listRecommendations } from "#lib/server/recommendations.ts";
import {
  createTestContext,
  insertUser,
  partialEvent,
  redirectLocation,
  signedInLocals,
} from "#lib/server/testing.ts";
import { actions, load } from "./+page.server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));
// No TMDB or Movie of the Night tokens, so show lookup and where-to-watch stay offline.
vi.mock("$app/env/private", () => ({ TMDB_API_TOKEN: undefined, MOTN_API_KEY: undefined }));

const ada = signedInLocals("user-a", "ada@example.com");

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(data, { id: "user-b", name: "Bo", email: "bo@example.com" });
});

function runLoad(locals: App.Locals, list?: "recommended") {
  const url = new URL(list ? "http://localhost/me/recommended" : "http://localhost/me");
  return load(partialEvent<Parameters<typeof load>[0]>({ locals, params: { list }, url }));
}

const titles = (items: { title: string }[]) => items.map((item) => item.title);

type ActionName = keyof typeof actions;

function submit(name: ActionName, locals: App.Locals, fields: Record<string, string | Blob>) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  const request = new Request(`http://localhost/me?/${name}`, { method: "POST", body });
  return actions[name](
    partialEvent<Parameters<(typeof actions)[typeof name]>[0]>({ locals, request }),
  );
}

describe("load", () => {
  it("sends anonymous visitors to the landing page", async () => {
    expect(await redirectLocation(() => runLoad({}))).toBe("/");
  });

  it("sends users without a handle to /welcome", async () => {
    expect(await redirectLocation(() => runLoad(ada))).toBe("/welcome");
  });

  it("returns the signed-in user's handle and only their items", async () => {
    await setHandle(data, "user-a", "ada");
    await createRecommendation(data, "user-a", { title: "Silo" });
    await createRecommendation(data, "user-b", { title: "Severance" });

    expect(await runLoad(ada)).toMatchObject({
      name: "Test",
      handle: "ada",
      consumed: false,
      editingId: null,
      items: [{ title: "Silo" }],
    });
  });

  it("returns the services the user has hidden", async () => {
    await setHandle(data, "user-a", "ada");
    await setServiceHidden(data, "user-a", "binge", true);

    expect(await runLoad(ada)).toMatchObject({ hiddenServices: ["binge"] });
  });

  it("shows To consume at /me and Recommended at /me/recommended", async () => {
    await setHandle(data, "user-a", "ada");
    await createRecommendation(data, "user-a", { title: "Silo" });
    await createRecommendation(data, "user-a", { title: "Severance" }, { consumed: true });

    expect(await runLoad(ada)).toMatchObject({ consumed: false, items: [{ title: "Silo" }] });
    expect(await runLoad(ada, "recommended")).toMatchObject({
      consumed: true,
      items: [{ title: "Severance" }],
    });
  });
});

describe("actions", () => {
  it.each<[ActionName, Record<string, string>]>([
    ["find", { show: "Silo" }],
    ["add", { title: "Silo" }],
    ["update", { id: "id-1", note: "changed" }],
    ["delete", { id: "id-1" }],
    ["consumed", { id: "id-1", consumed: "true" }],
  ])("%s rejects anonymous requests without writing", async (name, fields) => {
    await createRecommendation(data, "user-a", { title: "Severance", note: "original" });

    expect(await redirectLocation(() => submit(name, {}, fields))).toBe("/");
    expect(await listRecommendations(data, "user-a")).toMatchObject([
      { title: "Severance", note: "original", consumedAt: null },
    ]);
  });

  it("adds to the signed-in user's To consume list", async () => {
    expect(await submit("add", ada, { title: "Silo" })).toEqual({ added: "Silo", consumed: false });
    expect(titles(await listRecommendations(data, "user-a", { consumed: false }))).toEqual([
      "Silo",
    ]);
  });

  it("adds to Recommended when ticked as consumed", async () => {
    expect(await submit("add", ada, { title: "Silo", consumed: "on" })).toEqual({
      added: "Silo",
      consumed: true,
    });
    expect(titles(await listRecommendations(data, "user-a", { consumed: true }))).toEqual(["Silo"]);
  });

  it("moves the user's item to Recommended and back", async () => {
    await createRecommendation(data, "user-a", { title: "Severance" });

    await submit("consumed", ada, { id: "id-1", consumed: "true" });
    expect(titles(await listRecommendations(data, "user-a", { consumed: true }))).toEqual([
      "Severance",
    ]);

    await submit("consumed", ada, { id: "id-1", consumed: "false" });
    expect(titles(await listRecommendations(data, "user-a", { consumed: false }))).toEqual([
      "Severance",
    ]);
  });

  it("cannot move another user's item", async () => {
    const saved = await createRecommendation(data, "user-b", { title: "Severance" });
    if (!saved.ok) throw new Error("setup failed");

    const error = await submit("consumed", ada, {
      id: saved.recommendation.id,
      consumed: "true",
    }).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(isHttpError(error, 404)).toBe(true);
    expect(await listRecommendations(data, "user-b", { consumed: false })).toHaveLength(1);
  });

  it("cannot delete another user's item", async () => {
    const saved = await createRecommendation(data, "user-b", { title: "Severance" });
    if (!saved.ok) throw new Error("setup failed");

    const error = await submit("delete", ada, { id: saved.recommendation.id }).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(isHttpError(error, 404)).toBe(true);
    expect(await listRecommendations(data, "user-b")).toHaveLength(1);
  });
});

describe("import", () => {
  const exportFile = (items: unknown[]) =>
    new File([JSON.stringify({ format: "recommendo-lists", version: 1, items })], "lists.json");

  it("adds the file's items to the signed-in user's lists", async () => {
    const result = await submit("import", ada, {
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
    expect(await submit("import", ada, { file: "not a file" })).toMatchObject({
      status: 400,
      data: { imported: { ok: false, reason: "unreadable" } },
    });
  });

  it("sends anonymous visitors to the landing page", async () => {
    expect(
      await redirectLocation(() => submit("import", {}, { file: exportFile([{ title: "Silo" }]) })),
    ).toBe("/");
  });
});
