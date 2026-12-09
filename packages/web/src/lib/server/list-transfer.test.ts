import { beforeEach, describe, expect, it } from "vitest";
import type { DataContext } from "./context";
import { exportLists, importLists } from "./list-transfer";
import { createRecommendation, listRecommendations } from "./recommendations";
import { createTestContext, insertUser } from "./testing";

let ctx: DataContext;

const severance = {
  title: "Severance",
  url: "https://www.imdb.com/title/tt11280740/",
  note: "Go in knowing nothing.",
  imageUrl: "https://images.example.com/severance.jpg",
  description: "Mark leads a team of office workers whose memories have been surgically divided.",
  kind: "tv" as const,
  tmdbId: 95396,
  releaseDate: "2022-02-17",
};

const file = (items: unknown[], version = 2) =>
  JSON.stringify({ format: "recommendo-lists", version, exportedAt: "x", items });

beforeEach(async () => {
  ctx = await createTestContext();
  await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(ctx, { id: "user-b", name: "Bo", email: "bo@example.com" });
});

describe("exportLists", () => {
  it("exports both lists with dates as ISO strings and without ids", async () => {
    await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "1" });
    await createRecommendation(ctx, "user-a", { title: "Silo" });
    await createRecommendation(ctx, "user-b", { title: "Andor" });

    expect(await exportLists(ctx, "user-a")).toEqual({
      format: "recommendo-lists",
      version: 3,
      exportedAt: "2026-01-01T00:00:03.000Z", // after three saves, one clock tick each
      items: [
        {
          title: "Silo",
          note: null,
          url: null,
          description: null,
          imageUrl: null,
          kind: "tv",
          tmdbId: null,
          releaseDate: null,
          consumedAt: null,
          rating: null,
          createdAt: "2026-01-01T00:00:01.000Z",
        },
        {
          ...severance,
          consumedAt: "2026-01-01T00:00:00.000Z",
          rating: 1,
          createdAt: "2026-01-01T00:00:00.000Z",
        },
      ],
    });
  });
});

describe("importLists", () => {
  it("round-trips an export into another user's empty lists", async () => {
    await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "2" });
    await createRecommendation(ctx, "user-a", { title: "Silo", note: "Watch it" });
    const exported = await exportLists(ctx, "user-a");

    expect(await importLists(ctx, "user-b", JSON.stringify(exported))).toEqual({
      ok: true,
      added: 2,
      updated: 0,
    });
    expect((await exportLists(ctx, "user-b")).items).toEqual(exported.items);
  });

  it("derives the service from the link", async () => {
    await importLists(
      ctx,
      "user-a",
      file([{ title: "Wednesday", url: "https://www.netflix.com/title/81231974" }]),
    );
    expect(await listRecommendations(ctx, "user-a")).toMatchObject([{ service: "netflix" }]);
  });

  it("replaces shows already on the lists, matched by TMDB id, and keeps others", async () => {
    await createRecommendation(ctx, "user-a", { ...severance, note: "Old note" });
    await createRecommendation(ctx, "user-a", { title: "Silo" });

    const result = await importLists(
      ctx,
      "user-a",
      file([
        { ...severance, note: "New note", consumedAt: "2026-03-01T00:00:00.000Z" },
        { title: "Andor", tmdbId: 83867 },
      ]),
    );

    expect(result).toEqual({ ok: true, added: 1, updated: 1 });
    expect(await listRecommendations(ctx, "user-a", { consumed: true })).toMatchObject([
      { title: "Severance", note: "New note", consumedAt: new Date("2026-03-01T00:00:00.000Z") },
    ]);
    expect(
      (await listRecommendations(ctx, "user-a", { consumed: false })).map((item) => item.title),
    ).toEqual(["Andor", "Silo"]);
  });

  it("matches by kind as well as TMDB id", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(
      await importLists(ctx, "user-a", file([{ title: "A movie", kind: "movie", tmdbId: 95396 }])),
    ).toEqual({ ok: true, added: 1, updated: 0 });
  });

  it("reads a version 1 file as TV, with its first air dates as release dates", async () => {
    const v1Item = { title: "Severance", tmdbId: 95396, firstAirDate: "2022-02-17" };

    expect(await importLists(ctx, "user-a", file([v1Item], 1))).toEqual({
      ok: true,
      added: 1,
      updated: 0,
    });
    expect(await listRecommendations(ctx, "user-a")).toMatchObject([
      { kind: "tv", tmdbId: 95396, releaseDate: "2022-02-17" },
    ]);
  });

  it("matches shows without a TMDB id by title", async () => {
    await createRecommendation(ctx, "user-a", { title: "Silo" });

    expect(await importLists(ctx, "user-a", file([{ title: "Silo", note: "Hi" }]))).toEqual({
      ok: true,
      added: 0,
      updated: 1,
    });
    expect(await listRecommendations(ctx, "user-a")).toMatchObject([{ title: "Silo", note: "Hi" }]);
  });

  it("leaves other users' shows alone", async () => {
    await createRecommendation(ctx, "user-b", { ...severance, note: "Bo's note" });

    await importLists(ctx, "user-a", file([{ ...severance, note: "Ada's note" }]));

    expect(await listRecommendations(ctx, "user-b")).toMatchObject([{ note: "Bo's note" }]);
  });

  it.each([
    ["not JSON", "{"],
    ["another format", JSON.stringify({ format: "other", version: 1, items: [] })],
    ["a newer version", JSON.stringify({ format: "recommendo-lists", version: 4, items: [] })],
    ["items that aren't a list", JSON.stringify({ format: "recommendo-lists", version: 2 })],
  ])("rejects %s as unreadable", async (_, json) => {
    expect(await importLists(ctx, "user-a", json)).toEqual({ ok: false, reason: "unreadable" });
  });

  it.each([
    ["a missing title", { note: "x" }],
    ["a javascript: link", { title: "Silo", url: "javascript:alert(1)" }],
    ["a non-string note", { title: "Silo", note: 5 }],
    ["a TMDB id that isn't a number", { title: "Silo", tmdbId: "abc" }],
    ["an unknown kind", { title: "Silo", kind: "podcast" }],
    ["a bad date", { title: "Silo", consumedAt: "yesterday" }],
  ])("rejects the whole file for %s, saving nothing", async (_, bad) => {
    const result = await importLists(ctx, "user-a", file([{ title: "Andor" }, bad]));

    expect(result).toMatchObject({ ok: false, reason: "invalid_item", index: 1 });
    expect(await listRecommendations(ctx, "user-a")).toEqual([]);
  });

  it("rejects a file that has the same show twice", async () => {
    expect(await importLists(ctx, "user-a", file([severance, severance]))).toEqual({
      ok: false,
      reason: "duplicate_item",
      index: 1,
      title: "Severance",
    });
  });

  it("reads a version 2 file as unrated", async () => {
    await importLists(
      ctx,
      "user-a",
      file([{ title: "Silo", consumedAt: "2025-06-01T00:00:00.000Z" }], 2),
    );
    expect(await listRecommendations(ctx, "user-a")).toMatchObject([{ rating: null }]);
  });

  it("leaves content on To consume unrated", async () => {
    await importLists(ctx, "user-a", file([{ title: "Silo", rating: 1 }], 3));
    expect(await listRecommendations(ctx, "user-a")).toMatchObject([{ rating: null }]);
  });

  it("rejects a rating that isn't a tier", async () => {
    const consumedAt = "2025-06-01T00:00:00.000Z";
    expect(
      await importLists(ctx, "user-a", file([{ title: "Silo", consumedAt, rating: 4 }], 3)),
    ).toEqual({ ok: false, reason: "invalid_item", index: 0, title: "Silo" });
  });

  it("rejects a file that would make more than five God-tier TV shows", async () => {
    for (const title of ["tv 1", "tv 2", "tv 3"]) {
      await createRecommendation(ctx, "user-a", { title }, { consumed: true, rating: "1" });
    }
    const consumedAt = "2025-06-01T00:00:00.000Z";
    const items = ["tv 4", "tv 5", "tv 6"].map((title) => ({ title, consumedAt, rating: 1 }));
    // Movies have a limit of their own.
    items.push({ title: "movie 1", consumedAt, rating: 1, kind: "movie" } as (typeof items)[0]);

    expect(await importLists(ctx, "user-a", file(items, 3))).toEqual({
      ok: false,
      reason: "too_many_god_tier",
      kind: "tv",
    });
    expect(await listRecommendations(ctx, "user-a")).toHaveLength(3);
  });

  it("counts a God-tier show the file replaces once", async () => {
    const titles = ["tv 1", "tv 2", "tv 3", "tv 4", "tv 5"];
    for (const title of titles) {
      await createRecommendation(ctx, "user-a", { title }, { consumed: true, rating: "1" });
    }
    const consumedAt = "2025-06-01T00:00:00.000Z";
    const items = titles.map((title) => ({ title, consumedAt, rating: 1 }));

    expect(await importLists(ctx, "user-a", file(items, 3))).toEqual({
      ok: true,
      added: 0,
      updated: 5,
    });
  });

  it("accepts an empty file", async () => {
    expect(await importLists(ctx, "user-a", file([]))).toEqual({ ok: true, added: 0, updated: 0 });
  });
});
