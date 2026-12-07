import { isHttpError } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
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

function runLoad(locals: App.Locals) {
  return load(
    partialEvent<Parameters<typeof load>[0]>({ locals, url: new URL("http://localhost/me") }),
  );
}

type ActionName = keyof typeof actions;

function submit(name: ActionName, locals: App.Locals, fields: Record<string, string>) {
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
      editingId: null,
      items: [{ title: "Silo" }],
    });
  });
});

describe("actions", () => {
  it.each<[ActionName, Record<string, string>]>([
    ["find", { show: "Silo" }],
    ["add", { title: "Silo" }],
    ["update", { id: "id-1", note: "changed" }],
    ["delete", { id: "id-1" }],
  ])("%s rejects anonymous requests without writing", async (name, fields) => {
    await createRecommendation(data, "user-a", { title: "Severance", note: "original" });

    expect(await redirectLocation(() => submit(name, {}, fields))).toBe("/");
    expect(await listRecommendations(data, "user-a")).toMatchObject([
      { title: "Severance", note: "original" },
    ]);
  });

  it("adds to the signed-in user's list", async () => {
    expect(await submit("add", ada, { title: "Silo" })).toEqual({ added: "Silo" });
    expect((await listRecommendations(data, "user-a")).map((item) => item.title)).toEqual(["Silo"]);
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
