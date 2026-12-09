import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { DataContext } from "./context";
import { profile, recommendation, user } from "./db/schema";
import { setHandle } from "./profiles";
import {
  createRecommendation,
  deleteRecommendation,
  getPublicList,
  listGodTier,
  listRecommendations,
  setConsumed,
  setRating,
  updateNoteAndDescription,
  updateRecommendation,
  type Recommendation,
} from "./recommendations";
import { createTestContext, insertUser } from "./testing";

let ctx: DataContext;

const titles = (items: Recommendation[]) => items.map((item) => item.title);

const severance = {
  title: "Severance",
  url: "https://www.imdb.com/title/tt11280740/",
  note: "Go in knowing nothing.",
  imageUrl: "https://images.example.com/severance.jpg",
  description: "Mark leads a team of office workers whose memories have been surgically divided.",
  kind: "tv",
  tmdbId: 95396,
  releaseDate: "2022-02-17",
};

beforeEach(async () => {
  ctx = await createTestContext();
  await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(ctx, { id: "user-b", name: "Bo", email: "bo@example.com" });
});

describe("createRecommendation", () => {
  it("saves every field", async () => {
    expect(await createRecommendation(ctx, "user-a", severance)).toEqual({
      ok: true,
      recommendation: {
        id: "id-1",
        title: "Severance",
        url: "https://www.imdb.com/title/tt11280740/",
        note: "Go in knowing nothing.",
        imageUrl: "https://images.example.com/severance.jpg",
        service: null,
        description:
          "Mark leads a team of office workers whose memories have been surgically divided.",
        kind: "tv",
        tmdbId: 95396,
        releaseDate: "2022-02-17",
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
  });

  it("trims text, stores empty optional fields as null and normalises URLs", async () => {
    expect(
      await createRecommendation(ctx, "user-a", {
        title: "  Slow Horses ",
        url: " HTTPS://TV.Apple.com/show/slow-horses ",
        note: "   ",
        imageUrl: "",
        description: "  ",
        tmdbId: "",
        releaseDate: "",
      }),
    ).toEqual({
      ok: true,
      recommendation: {
        id: "id-1",
        title: "Slow Horses",
        url: "https://tv.apple.com/show/slow-horses",
        note: null,
        imageUrl: null,
        service: "apple-tv",
        description: null,
        kind: "tv",
        tmdbId: null,
        releaseDate: null,
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
  });

  it("reports every invalid field and saves nothing", async () => {
    expect(
      await createRecommendation(ctx, "user-a", {
        title: "x".repeat(201),
        url: "javascript:alert(1)",
        note: "x".repeat(2001),
        imageUrl: "not a url",
        description: "x".repeat(4001),
        kind: "podcast",
        tmdbId: "12abc",
        releaseDate: "2022-02-30",
      }),
    ).toEqual({
      ok: false,
      reason: "invalid",
      errors: {
        title: "too_long",
        url: "invalid",
        note: "too_long",
        imageUrl: "invalid",
        description: "too_long",
        kind: "invalid",
        tmdbId: "invalid",
        releaseDate: "invalid",
      },
    });
    expect(await listRecommendations(ctx, "user-a")).toEqual([]);
  });

  it("adds to To consume unless marked consumed", async () => {
    const toConsume = await createRecommendation(ctx, "user-a", { title: "Andor" });
    const consumed = await createRecommendation(ctx, "user-a", severance, { consumed: true });

    expect(toConsume.ok && toConsume.recommendation.consumedAt).toBeNull();
    expect(consumed.ok && consumed.recommendation.consumedAt).toEqual(
      new Date("2026-01-01T00:00:01.000Z"),
    );
  });

  it("requires a title", async () => {
    expect(await createRecommendation(ctx, "user-a", { title: " " })).toEqual({
      ok: false,
      reason: "invalid",
      errors: { title: "required" },
    });
  });

  it.each(["ftp://example.com/file", "data:text/html,hi", "mailto:a@example.com"])(
    "rejects non-http(s) URL %j",
    async (url) => {
      expect(await createRecommendation(ctx, "user-a", { ...severance, url })).toEqual({
        ok: false,
        reason: "invalid",
        errors: { url: "invalid" },
      });
    },
  );
});

describe("database constraints", () => {
  it("rejects a non-http(s) URL written without validation", async () => {
    await expect(
      ctx.db.insert(recommendation).values({
        id: "raw",
        userId: "user-a",
        title: "Bad",
        url: "javascript:alert(1)",
        createdAt: new Date(0),
        updatedAt: new Date(0),
      }),
    ).rejects.toMatchObject({
      cause: {
        message: "SQLITE_CONSTRAINT: CHECK constraint failed: recommendation_url_scheme_check",
      },
    });
  });

  it("rejects a rating on To consume written without the app", async () => {
    await expect(
      ctx.db.insert(recommendation).values({
        id: "raw",
        userId: "user-a",
        title: "Unwatched",
        rating: 1,
        createdAt: new Date(0),
        updatedAt: new Date(0),
      }),
    ).rejects.toMatchObject({
      cause: {
        message: "SQLITE_CONSTRAINT: CHECK constraint failed: recommendation_rating_consumed_check",
      },
    });
  });

  it("rejects moving a rated item back to To consume without clearing its rating", async () => {
    await ctx.db.insert(recommendation).values({
      id: "raw",
      userId: "user-a",
      title: "Watched",
      rating: 1,
      consumedAt: new Date(0),
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });

    await expect(
      ctx.db.update(recommendation).set({ consumedAt: null }).where(eq(recommendation.id, "raw")),
    ).rejects.toMatchObject({
      cause: {
        message: "SQLITE_CONSTRAINT: CHECK constraint failed: recommendation_rating_consumed_check",
      },
    });
  });

  it("rejects a second row for the same user, kind and TMDB id written without the app", async () => {
    const row = {
      userId: "user-a",
      title: "Severance",
      tmdbId: 95396,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    };
    await ctx.db.insert(recommendation).values({ ...row, id: "raw-1" });

    await expect(
      ctx.db.insert(recommendation).values({ ...row, id: "raw-2" }),
    ).rejects.toMatchObject({
      cause: {
        message:
          "SQLITE_CONSTRAINT: UNIQUE constraint failed: recommendation.user_id, recommendation.kind, recommendation.tmdb_id",
      },
    });
  });

  it("deletes a user's profile and recommendations with the user", async () => {
    await setHandle(ctx, "user-a", "ada");
    await createRecommendation(ctx, "user-a", severance);

    await ctx.db.delete(user).where(eq(user.id, "user-a"));

    expect(await ctx.db.select().from(recommendation)).toEqual([]);
    expect(await ctx.db.select().from(profile)).toEqual([]);
  });
});

describe("listRecommendations", () => {
  it("returns only the user's items, newest first", async () => {
    await createRecommendation(ctx, "user-a", { title: "The Bear" });
    await createRecommendation(ctx, "user-b", { title: "Andor" });
    await createRecommendation(ctx, "user-a", { title: "Shōgun" });

    expect(await listRecommendations(ctx, "user-a")).toEqual([
      {
        id: "id-3",
        title: "Shōgun",
        url: null,
        note: null,
        imageUrl: null,
        service: null,
        description: null,
        kind: "tv",
        tmdbId: null,
        releaseDate: null,
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:02.000Z"),
        updatedAt: new Date("2026-01-01T00:00:02.000Z"),
      },
      {
        id: "id-1",
        title: "The Bear",
        url: null,
        note: null,
        imageUrl: null,
        service: null,
        description: null,
        kind: "tv",
        tmdbId: null,
        releaseDate: null,
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);
  });

  it("returns one list when asked", async () => {
    await createRecommendation(ctx, "user-a", { title: "The Bear" });
    await createRecommendation(ctx, "user-a", { title: "Shōgun" }, { consumed: true });

    expect(titles(await listRecommendations(ctx, "user-a", { consumed: false }))).toEqual([
      "The Bear",
    ]);
    expect(titles(await listRecommendations(ctx, "user-a", { consumed: true }))).toEqual([
      "Shōgun",
    ]);
  });

  it("puts the most recently consumed first on Recommended", async () => {
    await createRecommendation(ctx, "user-a", { title: "The Bear" });
    await createRecommendation(ctx, "user-a", { title: "Shōgun" }, { consumed: true });
    await setConsumed(ctx, "user-a", "id-1", true);

    expect(titles(await listRecommendations(ctx, "user-a", { consumed: true }))).toEqual([
      "The Bear",
      "Shōgun",
    ]);
  });
});

describe("setConsumed", () => {
  it("moves the user's item to Recommended and back", async () => {
    await createRecommendation(ctx, "user-a", severance);

    const consumed = await setConsumed(ctx, "user-a", "id-1", true);
    expect(
      consumed.ok && [consumed.recommendation.consumedAt, consumed.recommendation.updatedAt],
    ).toEqual([new Date("2026-01-01T00:00:01.000Z"), new Date("2026-01-01T00:00:01.000Z")]);

    const unconsumed = await setConsumed(ctx, "user-a", "id-1", false);
    expect(
      unconsumed.ok && [unconsumed.recommendation.consumedAt, unconsumed.recommendation.updatedAt],
    ).toEqual([null, new Date("2026-01-01T00:00:02.000Z")]);
  });

  it("rates the item as it moves to Recommended", async () => {
    await createRecommendation(ctx, "user-a", severance);

    const result = await setConsumed(ctx, "user-a", "id-1", true, { rating: "2" });

    expect(result.ok && result.recommendation.rating).toBe(2);
  });

  it("clears the rating when the item moves back to To consume", async () => {
    await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "1" });

    const result = await setConsumed(ctx, "user-a", "id-1", false, { rating: "1" });

    expect(result.ok && result.recommendation.rating).toBeNull();
  });

  it("rejects a rating that isn't a tier and leaves the item where it was", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await setConsumed(ctx, "user-a", "id-1", true, { rating: "4" })).toEqual({
      ok: false,
      reason: "invalid",
      errors: { rating: "invalid" },
    });
    const [saved] = await listRecommendations(ctx, "user-a");
    expect(saved?.consumedAt).toBeNull();
  });

  it("does not let another user move the item", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await setConsumed(ctx, "user-b", "id-1", true)).toEqual({
      ok: false,
      reason: "not_found",
    });
    const [saved] = await listRecommendations(ctx, "user-a");
    expect(saved?.consumedAt).toBeNull();
  });

  it("returns not_found for an unknown id", async () => {
    expect(await setConsumed(ctx, "user-a", "missing", true)).toEqual({
      ok: false,
      reason: "not_found",
    });
  });
});

/** Adds `count` God-tier items of `kind` to Recommended, titled "tv 1", "tv 2", … */
async function addGodTier(kind: "tv" | "movie", count: number) {
  for (let n = 1; n <= count; n++) {
    await createRecommendation(
      ctx,
      "user-a",
      { title: `${kind} ${n}`, kind },
      { consumed: true, rating: "1" },
    );
  }
}

const ratings = async () =>
  Object.fromEntries(
    (await listRecommendations(ctx, "user-a")).map((item) => [item.title, item.rating]),
  );

describe("rating", () => {
  it("is saved on content added to Recommended", async () => {
    const result = await createRecommendation(ctx, "user-a", severance, {
      consumed: true,
      rating: "3",
    });

    expect(result.ok && result.recommendation.rating).toBe(3);
  });

  it("is left off content added to To consume", async () => {
    const result = await createRecommendation(ctx, "user-a", severance, { rating: "1" });

    expect(result.ok && result.recommendation.rating).toBeNull();
  });

  it("is optional", async () => {
    const result = await createRecommendation(ctx, "user-a", severance, {
      consumed: true,
      rating: "",
    });

    expect(result.ok && result.recommendation.rating).toBeNull();
  });

  it("must be a tier", async () => {
    expect(
      await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "0" }),
    ).toEqual({ ok: false, reason: "invalid", errors: { rating: "invalid" } });
    expect(await listRecommendations(ctx, "user-a")).toEqual([]);
  });

  it("allows five God-tier TV shows and five God-tier movies", async () => {
    await addGodTier("tv", 5);
    await addGodTier("movie", 5);

    expect(await listGodTier(ctx, "user-a")).toHaveLength(10);
  });

  it("reports God-tier as full, with the items that are God-tier, and saves nothing", async () => {
    await addGodTier("tv", 5);
    await addGodTier("movie", 1);

    expect(
      await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "1" }),
    ).toEqual({
      ok: false,
      reason: "god_tier_full",
      kind: "tv",
      godTier: [
        { id: "id-1", title: "tv 1", kind: "tv" },
        { id: "id-2", title: "tv 2", kind: "tv" },
        { id: "id-3", title: "tv 3", kind: "tv" },
        { id: "id-4", title: "tv 4", kind: "tv" },
        { id: "id-5", title: "tv 5", kind: "tv" },
      ],
    });
    expect(await listRecommendations(ctx, "user-a")).toHaveLength(6);
  });

  it("drops the chosen God-tier item to Close to Perfection to make room", async () => {
    await addGodTier("tv", 5);

    const result = await createRecommendation(ctx, "user-a", severance, {
      consumed: true,
      rating: "1",
      demoteId: "id-3",
    });

    expect(result.ok && result.recommendation.rating).toBe(1);
    expect(await ratings()).toEqual({
      Severance: 1,
      "tv 1": 1,
      "tv 2": 1,
      "tv 3": 2,
      "tv 4": 1,
      "tv 5": 1,
    });
  });

  it("keeps the item to drop while God-tier has room", async () => {
    await addGodTier("tv", 2);

    await createRecommendation(ctx, "user-a", severance, {
      consumed: true,
      rating: "1",
      demoteId: "id-1",
    });

    expect(await ratings()).toEqual({ Severance: 1, "tv 1": 1, "tv 2": 1 });
  });

  it("won't drop an item that isn't God-tier of the same kind", async () => {
    await addGodTier("tv", 5);
    await addGodTier("movie", 1);

    const result = await createRecommendation(ctx, "user-a", severance, {
      consumed: true,
      rating: "1",
      demoteId: "id-6",
    });

    expect(result).toMatchObject({ ok: false, reason: "god_tier_full" });
    expect(await ratings()).toEqual({
      "tv 1": 1,
      "tv 2": 1,
      "tv 3": 1,
      "tv 4": 1,
      "tv 5": 1,
      "movie 1": 1,
    });
  });

  it("does not let one user drop another user's God-tier item", async () => {
    await addGodTier("tv", 5);
    for (let n = 1; n <= 5; n++) {
      await createRecommendation(
        ctx,
        "user-b",
        { title: `b ${n}` },
        { consumed: true, rating: "1" },
      );
    }

    const result = await createRecommendation(ctx, "user-b", severance, {
      consumed: true,
      rating: "1",
      demoteId: "id-1",
    });

    expect(result).toMatchObject({ ok: false, reason: "god_tier_full" });
    expect((await ratings())["tv 1"]).toBe(1);
  });
});

describe("setRating", () => {
  it("rates an item on Recommended, and clears it", async () => {
    await createRecommendation(ctx, "user-a", severance, { consumed: true });

    const rated = await setRating(ctx, "user-a", "id-1", { rating: "3" });
    expect(rated.ok && [rated.recommendation.rating, rated.recommendation.updatedAt]).toEqual([
      3,
      new Date("2026-01-01T00:00:01.000Z"),
    ]);

    const cleared = await setRating(ctx, "user-a", "id-1", { rating: "" });
    expect(cleared.ok && cleared.recommendation.rating).toBeNull();
  });

  it("keeps an item God-tier when God-tier is full", async () => {
    for (let n = 1; n <= 5; n++) {
      await createRecommendation(
        ctx,
        "user-a",
        { title: `tv ${n}` },
        { consumed: true, rating: "1" },
      );
    }

    const result = await setRating(ctx, "user-a", "id-2", { rating: "1" });

    expect(result.ok && result.recommendation.rating).toBe(1);
  });

  it("swaps with the chosen God-tier item when God-tier is full", async () => {
    for (let n = 1; n <= 5; n++) {
      await createRecommendation(
        ctx,
        "user-a",
        { title: `tv ${n}` },
        { consumed: true, rating: "1" },
      );
    }
    await createRecommendation(ctx, "user-a", severance, { consumed: true, rating: "2" });

    expect(await setRating(ctx, "user-a", "id-6", { rating: "1" })).toMatchObject({
      ok: false,
      reason: "god_tier_full",
    });
    const result = await setRating(ctx, "user-a", "id-6", { rating: "1", demoteId: "id-5" });

    expect(result.ok && result.recommendation.rating).toBe(1);
    expect((await listGodTier(ctx, "user-a")).map((item) => item.title)).toEqual([
      "Severance",
      "tv 1",
      "tv 2",
      "tv 3",
      "tv 4",
    ]);
  });

  it("doesn't rate content on To consume", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await setRating(ctx, "user-a", "id-1", { rating: "1" })).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("does not let another user rate the item", async () => {
    await createRecommendation(ctx, "user-a", severance, { consumed: true });

    expect(await setRating(ctx, "user-b", "id-1", { rating: "1" })).toEqual({
      ok: false,
      reason: "not_found",
    });
    const [saved] = await listRecommendations(ctx, "user-a");
    expect(saved?.rating).toBeNull();
  });
});

describe("updateRecommendation", () => {
  it("replaces the fields and keeps the creation time", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(
      await updateRecommendation(ctx, "user-a", "id-1", { title: "Severance (season 2)" }),
    ).toEqual({
      ok: true,
      recommendation: {
        id: "id-1",
        title: "Severance (season 2)",
        url: null,
        note: null,
        imageUrl: null,
        service: null,
        description: null,
        kind: "tv",
        tmdbId: null,
        releaseDate: null,
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:01.000Z"),
      },
    });
  });

  it("does not let another user update the item", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await updateRecommendation(ctx, "user-b", "id-1", { title: "Mine now" })).toEqual({
      ok: false,
      reason: "not_found",
    });
    expect(await listRecommendations(ctx, "user-a")).toEqual([
      {
        id: "id-1",
        title: "Severance",
        url: "https://www.imdb.com/title/tt11280740/",
        note: "Go in knowing nothing.",
        imageUrl: "https://images.example.com/severance.jpg",
        service: null,
        description:
          "Mark leads a team of office workers whose memories have been surgically divided.",
        kind: "tv",
        tmdbId: 95396,
        releaseDate: "2022-02-17",
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    ]);
  });

  it("returns not_found for an unknown id", async () => {
    expect(await updateRecommendation(ctx, "user-a", "missing", severance)).toEqual({
      ok: false,
      reason: "not_found",
    });
  });

  it("validates before looking up the item", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await updateRecommendation(ctx, "user-a", "id-1", { title: "" })).toEqual({
      ok: false,
      reason: "invalid",
      errors: { title: "required" },
    });
  });
});

describe("updateNoteAndDescription", () => {
  it("changes the note and description and leaves the other fields alone", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(
      await updateNoteAndDescription(ctx, "user-a", "id-1", {
        note: " Season 2 is even better. ",
        description: "My own summary.",
      }),
    ).toEqual({
      ok: true,
      recommendation: {
        id: "id-1",
        title: "Severance",
        url: "https://www.imdb.com/title/tt11280740/",
        note: "Season 2 is even better.",
        imageUrl: "https://images.example.com/severance.jpg",
        service: null,
        description: "My own summary.",
        kind: "tv",
        tmdbId: 95396,
        releaseDate: "2022-02-17",
        consumedAt: null,
        rating: null,
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
        updatedAt: new Date("2026-01-01T00:00:01.000Z"),
      },
    });
  });

  it("clears empty fields", async () => {
    await createRecommendation(ctx, "user-a", severance);

    const result = await updateNoteAndDescription(ctx, "user-a", "id-1", {
      note: " ",
      description: "",
    });

    expect(result.ok && [result.recommendation.note, result.recommendation.description]).toEqual([
      null,
      null,
    ]);
  });

  it("rejects text that is too long and saves nothing", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(
      await updateNoteAndDescription(ctx, "user-a", "id-1", {
        note: "x".repeat(2001),
        description: "x".repeat(4001),
      }),
    ).toEqual({
      ok: false,
      reason: "invalid",
      errors: { note: "too_long", description: "too_long" },
    });
    const [saved] = await listRecommendations(ctx, "user-a");
    expect(saved?.note).toBe("Go in knowing nothing.");
  });

  it("does not let another user update the item", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(
      await updateNoteAndDescription(ctx, "user-b", "id-1", { note: "Mine now", description: "" }),
    ).toEqual({ ok: false, reason: "not_found" });
    const [saved] = await listRecommendations(ctx, "user-a");
    expect(saved?.note).toBe("Go in knowing nothing.");
  });
});

describe("deleteRecommendation", () => {
  it("deletes the user's own item", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await deleteRecommendation(ctx, "user-a", "id-1")).toBe(true);
    expect(await listRecommendations(ctx, "user-a")).toEqual([]);
  });

  it("does not let another user delete the item", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(await deleteRecommendation(ctx, "user-b", "id-1")).toBe(false);
    expect(await listRecommendations(ctx, "user-a")).toHaveLength(1);
  });
});

describe("getPublicList", () => {
  it("returns the owner's name, image and items for a handle in any case", async () => {
    await ctx.db
      .update(user)
      .set({ image: "https://lh3.googleusercontent.com/ada" })
      .where(eq(user.id, "user-a"));
    await setHandle(ctx, "user-a", "ada");
    await createRecommendation(ctx, "user-a", severance);
    await createRecommendation(ctx, "user-b", { title: "Andor" });

    expect(await getPublicList(ctx, "@ADA")).toEqual({
      handle: "ada",
      name: "Ada",
      image: "https://lh3.googleusercontent.com/ada",
      items: [
        {
          id: "id-1",
          title: "Severance",
          url: "https://www.imdb.com/title/tt11280740/",
          note: "Go in knowing nothing.",
          imageUrl: "https://images.example.com/severance.jpg",
          service: null,
          description:
            "Mark leads a team of office workers whose memories have been surgically divided.",
          kind: "tv",
          tmdbId: 95396,
          releaseDate: "2022-02-17",
          consumedAt: null,
          rating: null,
          createdAt: new Date("2026-01-01T00:00:01.000Z"),
          updatedAt: new Date("2026-01-01T00:00:01.000Z"),
        },
      ],
    });
  });

  it("returns one list when asked", async () => {
    await setHandle(ctx, "user-a", "ada");
    await createRecommendation(ctx, "user-a", { title: "The Bear" });
    await createRecommendation(ctx, "user-a", { title: "Shōgun" }, { consumed: true });

    const recommended = await getPublicList(ctx, "ada", { consumed: true });
    const toConsume = await getPublicList(ctx, "ada", { consumed: false });

    expect(recommended && titles(recommended.items)).toEqual(["Shōgun"]);
    expect(toConsume && titles(toConsume.items)).toEqual(["The Bear"]);
  });

  it("returns an empty list for a handle with no items", async () => {
    await setHandle(ctx, "user-b", "bo-b");

    expect(await getPublicList(ctx, "bo-b")).toEqual({
      handle: "bo-b",
      name: "Bo",
      image: null,
      items: [],
    });
  });

  it("returns undefined for an unknown handle", async () => {
    expect(await getPublicList(ctx, "nobody")).toBeUndefined();
  });
});

describe("service", () => {
  it.each([
    ["https://www.netflix.com/title/80057281", "netflix"],
    ["https://www.stan.com.au/watch/bump", "stan"],
    ["https://www.justwatch.com/us/tv-show/severance", null],
  ])("is derived from the link %s", async (url, service) => {
    const result = await createRecommendation(ctx, "user-a", { title: "Show", url });

    expect(result.ok && result.recommendation.service).toBe(service);
  });

  it("is cleared when the link is removed", async () => {
    await createRecommendation(ctx, "user-a", {
      title: "Stranger Things",
      url: "https://www.netflix.com/title/80057281",
    });

    const result = await updateRecommendation(ctx, "user-a", "id-1", { title: "Stranger Things" });

    expect(result.ok && result.recommendation.service).toBeNull();
  });
});

describe("one recommendation per show", () => {
  it("rejects a second recommendation of the same TMDB show", async () => {
    await createRecommendation(ctx, "user-a", severance);

    expect(
      await createRecommendation(ctx, "user-a", { title: "Severance again", tmdbId: "95396" }),
    ).toEqual({
      ok: false,
      reason: "duplicate",
      existingId: "id-1",
      existingConsumed: false,
      existingKind: "tv",
    });
    expect(await listRecommendations(ctx, "user-a")).toHaveLength(1);
  });

  it("reports that the show is already on Recommended", async () => {
    await createRecommendation(ctx, "user-a", severance, { consumed: true });

    expect(await createRecommendation(ctx, "user-a", severance)).toEqual({
      ok: false,
      reason: "duplicate",
      existingId: "id-1",
      existingConsumed: true,
      existingKind: "tv",
    });
  });

  it("reports a duplicate, not an error, when two saves of the same show race", async () => {
    // Both duplicate checks run before either insert, so the second insert hits the unique index.
    const results = await Promise.all([
      createRecommendation(ctx, "user-a", severance),
      createRecommendation(ctx, "user-a", severance),
    ]);

    expect(results.map((result) => (result.ok ? result.recommendation.id : result))).toEqual([
      "id-1",
      {
        ok: false,
        reason: "duplicate",
        existingId: "id-1",
        existingConsumed: false,
        existingKind: "tv",
      },
    ]);
    expect(await listRecommendations(ctx, "user-a")).toHaveLength(1);
  });

  it("lets a series and a movie with the same TMDB id both be on the list", async () => {
    await createRecommendation(ctx, "user-a", severance);

    const result = await createRecommendation(ctx, "user-a", {
      title: "A movie",
      kind: "movie",
      tmdbId: "95396",
    });

    expect(result.ok && result.recommendation.kind).toBe("movie");
    expect(await listRecommendations(ctx, "user-a")).toHaveLength(2);
  });

  it("reports the kind of the item already on the list", async () => {
    const dune = { title: "Dune", kind: "movie", tmdbId: 438631 };
    await createRecommendation(ctx, "user-a", dune);

    expect(await createRecommendation(ctx, "user-a", dune)).toEqual({
      ok: false,
      reason: "duplicate",
      existingId: "id-1",
      existingConsumed: false,
      existingKind: "movie",
    });
  });

  it("lets different users recommend the same show", async () => {
    await createRecommendation(ctx, "user-a", severance);

    const result = await createRecommendation(ctx, "user-b", severance);

    expect(result.ok).toBe(true);
  });

  it("allows any number of recommendations without a TMDB id", async () => {
    await createRecommendation(ctx, "user-a", { title: "Home video" });
    await createRecommendation(ctx, "user-a", { title: "Another home video" });

    expect(await listRecommendations(ctx, "user-a")).toHaveLength(2);
  });

  it("rejects changing an item to a show already on the list", async () => {
    await createRecommendation(ctx, "user-a", severance);
    await createRecommendation(ctx, "user-a", { title: "Slow Horses" });

    expect(
      await updateRecommendation(ctx, "user-a", "id-2", { title: "Severance", tmdbId: 95396 }),
    ).toEqual({
      ok: false,
      reason: "duplicate",
      existingId: "id-1",
      existingConsumed: false,
      existingKind: "tv",
    });
  });

  it("lets an item be re-saved with its own TMDB id", async () => {
    await createRecommendation(ctx, "user-a", severance);

    const result = await updateRecommendation(ctx, "user-a", "id-1", {
      ...severance,
      note: "Season 2 too.",
    });

    expect(result.ok && result.recommendation.note).toBe("Season 2 too.");
  });
});
