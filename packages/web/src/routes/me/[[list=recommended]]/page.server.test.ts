import { isHttpError } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { setServiceHidden } from "#lib/server/preferences.ts";
import { setHandle } from "#lib/server/profiles.ts";
import {
  createRecommendation,
  listGodTier,
  listRecommendations,
} from "#lib/server/recommendations.ts";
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

/** Adds `count` God-tier TV shows to Ada's Recommended, titled "tv 1", "tv 2", … */
async function addGodTierShows(count: number) {
  for (let n = 1; n <= count; n++) {
    await createRecommendation(
      data,
      "user-a",
      { title: `tv ${n}` },
      { consumed: true, rating: "1" },
    );
  }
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
      consumed: false,
      editingId: null,
      items: [{ title: "Silo" }],
    });
  });

  it("returns TV and movies together, for the page to pick from", async () => {
    await setHandle(data, "user-a", "ada");
    await createRecommendation(data, "user-a", { title: "Silo" });
    await createRecommendation(data, "user-a", { title: "Dune", kind: "movie" });

    expect(await runLoad(ada)).toMatchObject({
      items: [
        { title: "Dune", kind: "movie" },
        { title: "Silo", kind: "tv" },
      ],
    });
  });

  it("returns the user's God-tier items, for the rating picker to offer a swap", async () => {
    await setHandle(data, "user-a", "ada");
    await addGodTierShows(1);

    expect(await runLoad(ada)).toMatchObject({
      godTier: [{ id: "id-1", title: "tv 1", kind: "tv" }],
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
    ["rate", { id: "id-1", rating: "1" }],
  ])("%s rejects anonymous requests without writing", async (name, fields) => {
    await createRecommendation(data, "user-a", { title: "Severance", note: "original" });

    expect(await redirectLocation(() => submit(name, {}, fields))).toBe("/");
    expect(await listRecommendations(data, "user-a")).toMatchObject([
      { title: "Severance", note: "original", consumedAt: null },
    ]);
  });

  it("adds to the signed-in user's To consume list", async () => {
    expect(await submit("add", ada, { title: "Silo" })).toEqual({
      added: "Silo",
      consumed: false,
      kind: "tv",
    });
    expect(titles(await listRecommendations(data, "user-a", { consumed: false }))).toEqual([
      "Silo",
    ]);
  });

  it("adds to Recommended when ticked as consumed", async () => {
    expect(await submit("add", ada, { title: "Silo", consumed: "on" })).toEqual({
      added: "Silo",
      consumed: true,
      kind: "tv",
    });
    expect(titles(await listRecommendations(data, "user-a", { consumed: true }))).toEqual(["Silo"]);
  });

  it("adds to Recommended with a rating", async () => {
    await submit("add", ada, { title: "Silo", consumed: "on", rating: "2" });
    expect(await listRecommendations(data, "user-a")).toMatchObject([{ rating: 2 }]);
  });

  it("adds a sixth God-tier show only in place of one of the five", async () => {
    await addGodTierShows(5);

    expect(await submit("add", ada, { title: "Silo", consumed: "on", rating: "1" })).toMatchObject({
      status: 409,
      data: { addFailed: { reason: "god_tier_full", kind: "tv" } },
    });
    expect(
      await submit("add", ada, { title: "Silo", consumed: "on", rating: "1", demote: "id-2" }),
    ).toEqual({ added: "Silo", consumed: true, kind: "tv" });
    expect((await listGodTier(data, "user-a")).map((item) => item.title)).toEqual([
      "Silo",
      "tv 1",
      "tv 3",
      "tv 4",
      "tv 5",
    ]);
  });

  it("adds a movie, with its release date", async () => {
    expect(
      await submit("add", ada, {
        title: "Dune",
        kind: "movie",
        tmdbId: "438631",
        releaseDate: "2021-09-15",
      }),
    ).toEqual({ added: "Dune", consumed: false, kind: "movie" });
    expect(await listRecommendations(data, "user-a")).toMatchObject([
      { title: "Dune", kind: "movie", tmdbId: 438631, releaseDate: "2021-09-15" },
    ]);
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

  it("rates the item as it moves to Recommended", async () => {
    await createRecommendation(data, "user-a", { title: "Severance" });

    await submit("consumed", ada, { id: "id-1", consumed: "true", rating: "3" });
    expect(await listRecommendations(data, "user-a")).toMatchObject([{ rating: 3 }]);
  });

  it("keeps the item on To consume when God-tier is full", async () => {
    await addGodTierShows(5);
    await createRecommendation(data, "user-a", { title: "Severance" });

    expect(
      await submit("consumed", ada, { id: "id-6", consumed: "true", rating: "1" }),
    ).toMatchObject({
      status: 409,
      data: { moveFailed: { id: "id-6", failed: { reason: "god_tier_full" } } },
    });
    expect(titles(await listRecommendations(data, "user-a", { consumed: false }))).toEqual([
      "Severance",
    ]);
  });

  it("rates an item on Recommended, in place of a God-tier one when full", async () => {
    await addGodTierShows(5);
    await createRecommendation(data, "user-a", { title: "Severance" }, { consumed: true });

    expect(await submit("rate", ada, { id: "id-6", rating: "1" })).toMatchObject({
      status: 409,
      data: { rateFailed: { id: "id-6", failed: { reason: "god_tier_full" } } },
    });
    expect(await submit("rate", ada, { id: "id-6", rating: "1", demote: "id-1" })).toEqual({
      rated: "id-6",
    });
    expect((await listGodTier(data, "user-a")).map((item) => item.title)).toEqual([
      "Severance",
      "tv 2",
      "tv 3",
      "tv 4",
      "tv 5",
    ]);
  });

  it("cannot rate another user's item", async () => {
    await createRecommendation(data, "user-b", { title: "Severance" }, { consumed: true });

    const error = await submit("rate", ada, { id: "id-1", rating: "1" }).then(
      () => undefined,
      (e: unknown) => e,
    );

    expect(isHttpError(error, 404)).toBe(true);
    expect(await listRecommendations(data, "user-b")).toMatchObject([{ rating: null }]);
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
