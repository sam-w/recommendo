import { describe, expect, it } from "vitest";
import type { ContentRef } from "../../content";
import { openCacheDb } from "../cache/client";
import { tmdbContentDetails } from "../cache/schema";
import type { TmdbContentDetails } from "../tmdb/client";
import { getContentDetails, type ContentDetailsDeps } from "./details";

const CHERNOBYL: ContentRef = { kind: "tv", tmdbId: 87108 };
const SILO: ContentRef = { kind: "tv", tmdbId: 125988 };
const DAY_MS = 24 * 60 * 60 * 1000;

const chernobyl: TmdbContentDetails = { genres: ["Drama"], status: "Ended" };

/**
 * A cache database in memory, a fake TMDB client serving `details` by `contentKey` (edit it
 * between calls), a clock starting 2026-01-01T00:00:00Z that tests move forward, and a record of
 * TMDB calls.
 */
async function setUp() {
  const details = new Map<string, TmdbContentDetails | Error>();
  const calls: string[] = [];
  const clock = { now: Date.UTC(2026, 0, 1) };
  const deps: ContentDetailsDeps = {
    cache: await openCacheDb(":memory:"),
    now: () => new Date(clock.now),
    tmdb: {
      getDetails: async (kind, id) => {
        calls.push(`${kind}:${id}`);
        const result = details.get(`${kind}:${id}`);
        if (result instanceof Error) throw result;
        return result;
      },
    },
  };
  return { deps, details, calls, clock };
}

describe("getContentDetails", () => {
  it("fetches each title once and caches it", async () => {
    const { deps, details, calls } = await setUp();
    details.set("tv:87108", chernobyl);
    details.set("tv:125988", { genres: ["Drama", "Sci-Fi & Fantasy"], status: "Returning Series" });

    expect(await getContentDetails(deps, [CHERNOBYL, SILO, CHERNOBYL])).toEqual({
      "tv:87108": { genres: ["Drama"], status: "Ended" },
      "tv:125988": { genres: ["Drama", "Sci-Fi & Fantasy"], status: "Returning Series" },
    });
    expect(calls).toEqual(["tv:87108", "tv:125988"]);
  });

  it("serves data under 7 days old from the cache", async () => {
    const { deps, details, calls, clock } = await setUp();
    details.set("tv:87108", chernobyl);
    await getContentDetails(deps, [CHERNOBYL]);
    details.set("tv:87108", { genres: ["Drama", "History"], status: "Ended" });
    clock.now += 7 * DAY_MS - 1;

    expect(await getContentDetails(deps, [CHERNOBYL])).toEqual({
      "tv:87108": { genres: ["Drama"], status: "Ended" },
    });
    expect(calls).toEqual(["tv:87108"]);
  });

  it("refetches data 7 days old", async () => {
    const { deps, details, calls, clock } = await setUp();
    details.set("tv:87108", chernobyl);
    await getContentDetails(deps, [CHERNOBYL]);
    details.set("tv:87108", { genres: ["Drama", "History"], status: "Ended" });
    clock.now += 7 * DAY_MS;

    expect(await getContentDetails(deps, [CHERNOBYL])).toEqual({
      "tv:87108": { genres: ["Drama", "History"], status: "Ended" },
    });
    expect(calls).toEqual(["tv:87108", "tv:87108"]);
  });

  it("keeps the cached data when a refresh fails", async () => {
    const { deps, details, clock } = await setUp();
    details.set("tv:87108", chernobyl);
    await getContentDetails(deps, [CHERNOBYL]);
    details.set("tv:87108", new Error("TMDB is down"));
    clock.now += 8 * DAY_MS;

    expect(await getContentDetails(deps, [CHERNOBYL])).toEqual({
      "tv:87108": { genres: ["Drama"], status: "Ended" },
    });
  });

  it("returns null for a title never fetched successfully", async () => {
    const { deps, details } = await setUp();
    details.set("tv:125988", new Error("TMDB is down"));

    expect(await getContentDetails(deps, [SILO])).toEqual({ "tv:125988": null });
  });

  it("caches a title TMDB doesn't know as having no genres or status", async () => {
    const { deps, calls } = await setUp();

    const unknown: ContentRef = { kind: "tv", tmdbId: 1 };
    expect(await getContentDetails(deps, [unknown])).toEqual({
      "tv:1": { genres: [], status: null },
    });
    expect(await getContentDetails(deps, [unknown])).toEqual({
      "tv:1": { genres: [], status: null },
    });
    expect(calls).toEqual(["tv:1"]);
  });

  it("deletes rows not refreshed for over 90 days", async () => {
    const { deps, details, clock } = await setUp();
    details.set("tv:87108", chernobyl);
    details.set("tv:125988", { genres: [], status: "Returning Series" });
    await getContentDetails(deps, [CHERNOBYL]);
    clock.now += 91 * DAY_MS;
    await getContentDetails(deps, [SILO]);

    const rows = await deps.cache
      .select({ kind: tmdbContentDetails.kind, tmdbId: tmdbContentDetails.tmdbId })
      .from(tmdbContentDetails);
    expect(rows).toEqual([{ kind: "tv", tmdbId: 125988 }]);
  });

  it("keeps a series and a movie with the same TMDB id apart", async () => {
    const { deps, details, calls } = await setUp();
    const movie: ContentRef = { kind: "movie", tmdbId: 87108 };
    details.set("tv:87108", chernobyl);
    details.set("movie:87108", { genres: ["Comedy"], status: "Released" });
    await getContentDetails(deps, [CHERNOBYL, movie]);

    expect(await getContentDetails(deps, [CHERNOBYL, movie])).toEqual({
      "tv:87108": { genres: ["Drama"], status: "Ended" },
      "movie:87108": { genres: ["Comedy"], status: "Released" },
    });
    expect(calls).toEqual(["tv:87108", "movie:87108"]);
  });
});
