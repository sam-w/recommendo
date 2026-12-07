import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openCacheDb } from "../cache/client";
import { motnLinks, tmdbWatchProviders } from "../cache/schema";
import type { WatchOffer, WatchProviders } from "../tmdb/client";
import { getAvailability, type AvailabilityDeps } from "./availability";
import type { MotnOption } from "./motn";

const CHERNOBYL = 87108;
const SILO = 125988;
const HOUR_MS = 60 * 60 * 1000;

const offer = (
  providerId: number,
  name: string,
  type: WatchOffer["type"],
  priority: number,
): WatchOffer => ({ providerId, name, type, priority });

const chernobylLink = "https://www.themoviedb.org/tv/87108-chernobyl/watch?locale=AU";

/**
 * A cache database in memory, fake TMDB and MotN clients serving `providers` and `links` by TMDB
 * id (edit them between calls), a clock starting 2026-01-01T00:00:00Z that tests move forward,
 * and a record of every TMDB and MotN call.
 */
async function setUp(options: { motn?: boolean } = {}) {
  const providers = new Map<number, WatchProviders | Error>();
  const links = new Map<number, MotnOption[] | Error>();
  const calls: string[] = [];
  const clock = { now: Date.UTC(2026, 0, 1) };
  const deps: AvailabilityDeps = {
    cache: await openCacheDb(":memory:"),
    now: () => new Date(clock.now),
    tmdb: {
      getWatchProviders: async (id, region) => {
        calls.push(`tmdb ${id} ${region}`);
        const result = providers.get(id);
        if (result instanceof Error) throw result;
        return result;
      },
    },
    motn:
      options.motn === false
        ? undefined
        : {
            getTvLinks: async (id, country) => {
              calls.push(`motn ${id} ${country}`);
              const result = links.get(id) ?? [];
              if (result instanceof Error) throw result;
              return result;
            },
          },
  };
  return { deps, providers, links, calls, clock };
}

/** Chernobyl on HBO Max, already fetched and cached, with the call record cleared. */
async function cachedChernobyl() {
  const setup = await setUp();
  setup.providers.set(CHERNOBYL, {
    link: chernobylLink,
    offers: [offer(1899, "HBO Max", "flatrate", 92)],
  });
  setup.links.set(CHERNOBYL, [
    { serviceId: "hbo", addonId: null, type: "subscription", link: "https://hbo.example/c" },
  ]);
  await getAvailability(setup.deps, [CHERNOBYL]);
  setup.calls.length = 0;
  return setup;
}

describe("getAvailability", () => {
  it("lists each service once, free before subscription, with deep links where known", async () => {
    const { deps, providers, links } = await setUp();
    providers.set(CHERNOBYL, {
      link: chernobylLink,
      offers: [
        offer(1899, "HBO Max", "flatrate", 92),
        offer(1825, "HBO Max Amazon Channel", "flatrate", 104),
        offer(385, "BINGE", "flatrate", 7),
        offer(8, "Netflix", "flatrate", 1),
        offer(1796, "Netflix Standard with Ads", "flatrate", 52),
        offer(119, "Amazon Prime Video", "flatrate", 3),
        offer(132, "SBS On Demand", "ads", 24),
        offer(135, "ABC iview", "free", 23),
        offer(119, "Amazon Prime Video", "free", 3),
        offer(2285, "JustWatch TV Free", "free", 6),
      ],
    });
    links.set(CHERNOBYL, [
      { serviceId: "hbo", addonId: null, type: "subscription", link: "https://hbo.example/c" },
      {
        serviceId: "prime",
        addonId: "bingeau",
        type: "addon",
        link: "https://prime.example/binge/c",
      },
      { serviceId: "sbsondemand", addonId: null, type: "free", link: "https://sbs.example/c" },
      {
        serviceId: "netflix",
        addonId: null,
        type: "subscription",
        link: "https://netflix.example/c",
      },
    ]);

    expect(await getAvailability(deps, [CHERNOBYL])).toEqual({
      [CHERNOBYL]: {
        free: [
          // Also on Prime Video by subscription; free wins.
          {
            serviceId: "prime-video",
            name: "Prime Video",
            link: null,
            logoUrl: "https://image.tmdb.org/t/p/w92/gMZdpavHmxFNnLpMHwVxfqeux2g.png",
          },
          { serviceId: "tmdb-2285", name: "JustWatch TV Free", link: null, logoUrl: null },
          {
            serviceId: "abc-iview",
            name: "ABC iview",
            link: null,
            logoUrl: "https://image.tmdb.org/t/p/w92/wy6HfNZHCKX2q9gTGk0Rgutd0VA.png",
          },
          {
            serviceId: "sbs-on-demand",
            name: "SBS On Demand",
            link: "https://sbs.example/c",
            logoUrl: "https://image.tmdb.org/t/p/w92/o337eBcyEUYm1kcFkgkaOLLjnEz.png",
          },
        ],
        subscription: [
          {
            serviceId: "netflix",
            name: "Netflix",
            link: "https://netflix.example/c",
            logoUrl: "https://image.tmdb.org/t/p/w92/rK1KljqmbvO9HQa1PBFLILWah72.png",
          },
          {
            serviceId: "binge",
            name: "Binge",
            link: "https://prime.example/binge/c",
            logoUrl: "https://image.tmdb.org/t/p/w92/1Hzele1xJnA7xfQyWKNQnTnWAio.png",
          },
          {
            serviceId: "hbo-max",
            name: "HBO Max",
            link: "https://hbo.example/c",
            logoUrl: "https://image.tmdb.org/t/p/w92/skypuy7SXuugIQeYg0IglmzoKaS.png",
          },
        ],
        tmdbLink: chernobylLink,
      },
    });
  });

  it("prefers a service's own link over one through an add-on", async () => {
    const { deps, providers, links } = await setUp();
    providers.set(CHERNOBYL, { link: null, offers: [offer(385, "BINGE", "flatrate", 7)] });
    links.set(CHERNOBYL, [
      { serviceId: "prime", addonId: "bingeau", type: "addon", link: "https://prime.example/c" },
      { serviceId: "binge", addonId: null, type: "subscription", link: "https://binge.example/c" },
    ]);

    expect((await getAvailability(deps, [CHERNOBYL]))[CHERNOBYL]?.subscription).toEqual([
      {
        serviceId: "binge",
        name: "Binge",
        link: "https://binge.example/c",
        logoUrl: "https://image.tmdb.org/t/p/w92/1Hzele1xJnA7xfQyWKNQnTnWAio.png",
      },
    ]);
  });

  it("reports a show streaming nowhere without asking MotN", async () => {
    const { deps, providers, calls } = await setUp();
    providers.set(SILO, { link: null, offers: [] });

    expect(await getAvailability(deps, [SILO])).toEqual({
      [SILO]: { free: [], subscription: [], tmdbLink: null },
    });
    expect(calls).toEqual([`tmdb ${SILO} AU`]);
  });

  it("treats a show TMDB doesn't know as streaming nowhere", async () => {
    const { deps } = await setUp();

    expect(await getAvailability(deps, [1])).toEqual({
      1: { free: [], subscription: [], tmdbLink: null },
    });
  });

  it("has no deep links, and makes no MotN calls, without a MotN key", async () => {
    const { deps, providers, calls } = await setUp({ motn: false });
    providers.set(SILO, { link: null, offers: [offer(350, "Apple TV", "flatrate", 4)] });

    expect(await getAvailability(deps, [SILO])).toEqual({
      [SILO]: {
        free: [],
        subscription: [
          {
            serviceId: "apple-tv",
            name: "Apple TV",
            link: null,
            logoUrl: "https://image.tmdb.org/t/p/w92/v9SnyvYt0U3KGgBH3Sbh3z4yODe.png",
          },
        ],
        tmdbLink: null,
      },
    });
    expect(calls).toEqual([`tmdb ${SILO} AU`]);
  });

  it("fetches each show once however often it is listed", async () => {
    const { deps, providers, calls } = await setUp();
    providers.set(SILO, { link: null, offers: [] });

    await getAvailability(deps, [SILO, SILO]);

    expect(calls).toEqual([`tmdb ${SILO} AU`]);
  });

  describe("caching", () => {
    it("makes no calls within a day", async () => {
      const { deps, calls, clock } = await cachedChernobyl();
      clock.now += 23 * HOUR_MS;

      await getAvailability(deps, [CHERNOBYL]);

      expect(calls).toEqual([]);
    });

    it("asks MotN again when TMDB lists a new service MotN can link", async () => {
      const { deps, providers, calls, clock } = await cachedChernobyl();
      clock.now += 25 * HOUR_MS;
      providers.set(CHERNOBYL, {
        link: chernobylLink,
        offers: [offer(1899, "HBO Max", "flatrate", 92), offer(135, "ABC iview", "free", 23)],
      });

      const result = await getAvailability(deps, [CHERNOBYL]);

      expect(calls).toEqual([`tmdb ${CHERNOBYL} AU`, `motn ${CHERNOBYL} au`]);
      expect(result[CHERNOBYL]?.free).toEqual([
        {
          serviceId: "abc-iview",
          name: "ABC iview",
          link: null,
          logoUrl: "https://image.tmdb.org/t/p/w92/wy6HfNZHCKX2q9gTGk0Rgutd0VA.png",
        },
      ]);
    });

    it("refreshes only TMDB after a day when the services haven't changed", async () => {
      const { deps, calls, clock } = await cachedChernobyl();
      clock.now += 25 * HOUR_MS;

      await getAvailability(deps, [CHERNOBYL]);

      expect(calls).toEqual([`tmdb ${CHERNOBYL} AU`]);
    });

    it("refreshes MotN after 30 days", async () => {
      const { deps, calls, clock } = await cachedChernobyl();
      clock.now += 30 * 24 * HOUR_MS; // 30 days

      await getAvailability(deps, [CHERNOBYL]);

      expect(calls).toEqual([`tmdb ${CHERNOBYL} AU`, `motn ${CHERNOBYL} au`]);
    });

    it("keeps the older data when a refresh fails", async () => {
      const { deps, providers, links, clock } = await cachedChernobyl();
      clock.now += 31 * 24 * HOUR_MS; // 31 days
      providers.set(CHERNOBYL, new Error("TMDB is down"));
      links.set(CHERNOBYL, new Error("quota used up"));

      expect(await getAvailability(deps, [CHERNOBYL])).toEqual({
        [CHERNOBYL]: {
          free: [],
          subscription: [
            {
              serviceId: "hbo-max",
              name: "HBO Max",
              link: "https://hbo.example/c",
              logoUrl: "https://image.tmdb.org/t/p/w92/skypuy7SXuugIQeYg0IglmzoKaS.png",
            },
          ],
          tmdbLink: chernobylLink,
        },
      });
    });

    it("returns null for a show that has never been fetched", async () => {
      const { deps, providers } = await setUp();
      providers.set(SILO, new Error("TMDB is down"));

      expect(await getAvailability(deps, [SILO])).toEqual({ [SILO]: null });
    });

    it("deletes data not refreshed for 90 days", async () => {
      const { deps, clock } = await cachedChernobyl();
      clock.now += 90 * 24 * HOUR_MS + 1; // just over 90 days

      await getAvailability(deps, []);

      expect(await deps.cache.select().from(tmdbWatchProviders)).toEqual([]);
      expect(await deps.cache.select().from(motnLinks)).toEqual([]);
    });
  });
});

describe("openCacheDb", () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true });
  });

  it("keeps existing data when opened again", async () => {
    dir = mkdtempSync(join(tmpdir(), "recommendo-cache-"));
    const url = `file:${join(dir, "cache.db")}`;
    const row = {
      tmdbId: SILO,
      region: "AU",
      link: null,
      offers: [],
      fetchedAt: new Date(Date.UTC(2026, 0, 1)),
    };
    await (await openCacheDb(url)).insert(tmdbWatchProviders).values(row);

    expect(await (await openCacheDb(url)).select().from(tmdbWatchProviders)).toEqual([row]);
  });
});
