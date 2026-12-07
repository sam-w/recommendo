import { describe, expect, it } from "vitest";
import { openCacheDb } from "../cache/client";
import { tmdbShowDetails } from "../cache/schema";
import type { TmdbShowDetails } from "../tmdb/client";
import { getShowDetails, type ShowDetailsDeps } from "./details";

const CHERNOBYL = 87108;
const SILO = 125988;
const DAY_MS = 24 * 60 * 60 * 1000;

const chernobyl: TmdbShowDetails = { genres: ["Drama"], status: "Ended" };

/**
 * A cache database in memory, a fake TMDB client serving `details` by id (edit it between calls),
 * a clock starting 2026-01-01T00:00:00Z that tests move forward, and a record of TMDB calls.
 */
async function setUp() {
  const details = new Map<number, TmdbShowDetails | Error>();
  const calls: number[] = [];
  const clock = { now: Date.UTC(2026, 0, 1) };
  const deps: ShowDetailsDeps = {
    cache: await openCacheDb(":memory:"),
    now: () => new Date(clock.now),
    tmdb: {
      getTvDetails: async (id) => {
        calls.push(id);
        const result = details.get(id);
        if (result instanceof Error) throw result;
        return result;
      },
    },
  };
  return { deps, details, calls, clock };
}

describe("getShowDetails", () => {
  it("fetches each show once and caches it", async () => {
    const { deps, details, calls } = await setUp();
    details.set(CHERNOBYL, chernobyl);
    details.set(SILO, { genres: ["Drama", "Sci-Fi & Fantasy"], status: "Returning Series" });

    expect(await getShowDetails(deps, [CHERNOBYL, SILO, CHERNOBYL])).toEqual({
      [CHERNOBYL]: { genres: ["Drama"], status: "Ended" },
      [SILO]: { genres: ["Drama", "Sci-Fi & Fantasy"], status: "Returning Series" },
    });
    expect(calls).toEqual([CHERNOBYL, SILO]);
  });

  it("serves data under 7 days old from the cache", async () => {
    const { deps, details, calls, clock } = await setUp();
    details.set(CHERNOBYL, chernobyl);
    await getShowDetails(deps, [CHERNOBYL]);
    details.set(CHERNOBYL, { genres: ["Drama", "History"], status: "Ended" });
    clock.now += 7 * DAY_MS - 1;

    expect(await getShowDetails(deps, [CHERNOBYL])).toEqual({
      [CHERNOBYL]: { genres: ["Drama"], status: "Ended" },
    });
    expect(calls).toEqual([CHERNOBYL]);
  });

  it("refetches data 7 days old", async () => {
    const { deps, details, calls, clock } = await setUp();
    details.set(CHERNOBYL, chernobyl);
    await getShowDetails(deps, [CHERNOBYL]);
    details.set(CHERNOBYL, { genres: ["Drama", "History"], status: "Ended" });
    clock.now += 7 * DAY_MS;

    expect(await getShowDetails(deps, [CHERNOBYL])).toEqual({
      [CHERNOBYL]: { genres: ["Drama", "History"], status: "Ended" },
    });
    expect(calls).toEqual([CHERNOBYL, CHERNOBYL]);
  });

  it("keeps the cached data when a refresh fails", async () => {
    const { deps, details, clock } = await setUp();
    details.set(CHERNOBYL, chernobyl);
    await getShowDetails(deps, [CHERNOBYL]);
    details.set(CHERNOBYL, new Error("TMDB is down"));
    clock.now += 8 * DAY_MS;

    expect(await getShowDetails(deps, [CHERNOBYL])).toEqual({
      [CHERNOBYL]: { genres: ["Drama"], status: "Ended" },
    });
  });

  it("returns null for a show never fetched successfully", async () => {
    const { deps, details } = await setUp();
    details.set(SILO, new Error("TMDB is down"));

    expect(await getShowDetails(deps, [SILO])).toEqual({ [SILO]: null });
  });

  it("caches a show TMDB doesn't know as having no genres or status", async () => {
    const { deps, calls } = await setUp();

    expect(await getShowDetails(deps, [1])).toEqual({ 1: { genres: [], status: null } });
    expect(await getShowDetails(deps, [1])).toEqual({ 1: { genres: [], status: null } });
    expect(calls).toEqual([1]);
  });

  it("deletes rows not refreshed for over 90 days", async () => {
    const { deps, details, clock } = await setUp();
    details.set(CHERNOBYL, chernobyl);
    details.set(SILO, { genres: [], status: "Returning Series" });
    await getShowDetails(deps, [CHERNOBYL]);
    clock.now += 91 * DAY_MS;
    await getShowDetails(deps, [SILO]);

    const rows = await deps.cache.select({ tmdbId: tmdbShowDetails.tmdbId }).from(tmdbShowDetails);
    expect(rows).toEqual([{ tmdbId: SILO }]);
  });
});
