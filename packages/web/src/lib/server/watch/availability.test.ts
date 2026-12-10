import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { afterEach, describe, expect, it } from "vitest";
import type { ContentRef } from "../../content";
import { openCacheDb } from "../cache/client";
import { motnLinks, tmdbContentDetails, tmdbWatchProviders } from "../cache/schema";
import type { WatchOffer, WatchProviders } from "../tmdb/client";
import { getAvailability, type AvailabilityDeps } from "./availability";
import type { MotnOption } from "./motn";

const CHERNOBYL: ContentRef = { kind: "tv", tmdbId: 87108 };
const SILO: ContentRef = { kind: "tv", tmdbId: 125988 };
const HOUR_MS = 60 * 60 * 1000;

const offer = (
  providerId: number,
  name: string,
  type: WatchOffer["type"],
  priority: number,
): WatchOffer => ({ providerId, name, type, priority });

const chernobylLink = "https://www.themoviedb.org/tv/87108-chernobyl/watch?locale=AU";

/**
 * A cache database in memory, fake TMDB and MotN clients serving `providers` and `links` by
 * `contentKey` (edit them between calls), a clock starting 2026-01-01T00:00:00Z that tests move
 * forward, and a record of every TMDB and MotN call.
 */
async function setUp(options: { motn?: boolean } = {}) {
  const providers = new Map<string, WatchProviders | Error>();
  const links = new Map<string, MotnOption[] | Error>();
  const calls: string[] = [];
  const clock = { now: Date.UTC(2026, 0, 1) };
  const deps: AvailabilityDeps = {
    cache: await openCacheDb(":memory:"),
    now: () => new Date(clock.now),
    tmdb: {
      getWatchProviders: async (kind, id, region) => {
        calls.push(`tmdb ${kind} ${id} ${region}`);
        const result = providers.get(`${kind}:${id}`);
        if (result instanceof Error) throw result;
        return result;
      },
    },
    motn:
      options.motn === false
        ? undefined
        : {
            getLinks: async (kind, id, country) => {
              calls.push(`motn ${kind} ${id} ${country}`);
              const result = links.get(`${kind}:${id}`) ?? [];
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
  setup.providers.set("tv:87108", {
    link: chernobylLink,
    offers: [offer(1899, "HBO Max", "flatrate", 92)],
  });
  setup.links.set("tv:87108", [
    { serviceId: "hbo", addonId: null, type: "subscription", link: "https://hbo.example/c" },
  ]);
  await getAvailability(setup.deps, [CHERNOBYL]);
  setup.calls.length = 0;
  return setup;
}

describe("getAvailability", () => {
  it("lists each service once, free before subscription, with deep links where known", async () => {
    const { deps, providers, links } = await setUp();
    providers.set("tv:87108", {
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
    links.set("tv:87108", [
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
      "tv:87108": {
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
    providers.set("tv:87108", { link: null, offers: [offer(385, "BINGE", "flatrate", 7)] });
    links.set("tv:87108", [
      { serviceId: "prime", addonId: "bingeau", type: "addon", link: "https://prime.example/c" },
      { serviceId: "binge", addonId: null, type: "subscription", link: "https://binge.example/c" },
    ]);

    expect((await getAvailability(deps, [CHERNOBYL]))["tv:87108"]?.subscription).toEqual([
      {
        serviceId: "binge",
        name: "Binge",
        link: "https://binge.example/c",
        logoUrl: "https://image.tmdb.org/t/p/w92/1Hzele1xJnA7xfQyWKNQnTnWAio.png",
      },
    ]);
  });

  it("reports a title streaming nowhere without asking MotN", async () => {
    const { deps, providers, calls } = await setUp();
    providers.set("tv:125988", { link: null, offers: [] });

    expect(await getAvailability(deps, [SILO])).toEqual({
      "tv:125988": { free: [], subscription: [], tmdbLink: null },
    });
    expect(calls).toEqual(["tmdb tv 125988 AU"]);
  });

  it("treats a title TMDB doesn't know as streaming nowhere", async () => {
    const { deps } = await setUp();

    expect(await getAvailability(deps, [{ kind: "tv", tmdbId: 1 }])).toEqual({
      "tv:1": { free: [], subscription: [], tmdbLink: null },
    });
  });

  it("has no deep links, and makes no MotN calls, without a MotN key", async () => {
    const { deps, providers, calls } = await setUp({ motn: false });
    providers.set("tv:125988", { link: null, offers: [offer(350, "Apple TV", "flatrate", 4)] });

    expect(await getAvailability(deps, [SILO])).toEqual({
      "tv:125988": {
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
    expect(calls).toEqual(["tmdb tv 125988 AU"]);
  });

  it("keeps a series and a movie with the same TMDB id apart", async () => {
    const { deps, providers, links, calls } = await setUp();
    const movie: ContentRef = { kind: "movie", tmdbId: 87108 };
    providers.set("tv:87108", { link: null, offers: [offer(1899, "HBO Max", "flatrate", 92)] });
    providers.set("movie:87108", { link: null, offers: [offer(135, "ABC iview", "free", 23)] });
    links.set("movie:87108", [
      { serviceId: "abciview", addonId: null, type: "free", link: "https://iview.example/m" },
    ]);

    const result = await getAvailability(deps, [CHERNOBYL, movie]);

    expect(result["tv:87108"]?.subscription.map((option) => option.serviceId)).toEqual(["hbo-max"]);
    expect(result["movie:87108"]?.free.map((option) => option.link)).toEqual([
      "https://iview.example/m",
    ]);
    // The two are fetched concurrently.
    expect(calls.toSorted()).toEqual([
      "motn movie 87108 au",
      "motn tv 87108 au",
      "tmdb movie 87108 AU",
      "tmdb tv 87108 AU",
    ]);
  });

  it("fetches each title once however often it is listed", async () => {
    const { deps, providers, calls } = await setUp();
    providers.set("tv:125988", { link: null, offers: [] });

    await getAvailability(deps, [SILO, SILO]);

    expect(calls).toEqual(["tmdb tv 125988 AU"]);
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
      providers.set("tv:87108", {
        link: chernobylLink,
        offers: [offer(1899, "HBO Max", "flatrate", 92), offer(135, "ABC iview", "free", 23)],
      });

      const result = await getAvailability(deps, [CHERNOBYL]);

      expect(calls).toEqual(["tmdb tv 87108 AU", "motn tv 87108 au"]);
      expect(result["tv:87108"]?.free).toEqual([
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

      expect(calls).toEqual(["tmdb tv 87108 AU"]);
    });

    it("refreshes MotN after 30 days", async () => {
      const { deps, calls, clock } = await cachedChernobyl();
      clock.now += 30 * 24 * HOUR_MS; // 30 days

      await getAvailability(deps, [CHERNOBYL]);

      expect(calls).toEqual(["tmdb tv 87108 AU", "motn tv 87108 au"]);
    });

    it("keeps the older data when a refresh fails", async () => {
      const { deps, providers, links, clock } = await cachedChernobyl();
      clock.now += 31 * 24 * HOUR_MS; // 31 days
      providers.set("tv:87108", new Error("TMDB is down"));
      links.set("tv:87108", new Error("quota used up"));

      expect(await getAvailability(deps, [CHERNOBYL])).toEqual({
        "tv:87108": {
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

    it("returns null for a title that has never been fetched", async () => {
      const { deps, providers } = await setUp();
      providers.set("tv:125988", new Error("TMDB is down"));

      expect(await getAvailability(deps, [SILO])).toEqual({ "tv:125988": null });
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
      kind: "tv" as const,
      tmdbId: 125988,
      region: "AU",
      link: null,
      offers: [],
      fetchedAt: new Date(Date.UTC(2026, 0, 1)),
    };
    await (await openCacheDb(url)).insert(tmdbWatchProviders).values(row);

    expect(await (await openCacheDb(url)).select().from(tmdbWatchProviders)).toEqual([row]);
  });

  it("moves rows from the TV-only v1 tables across as TV, and drops those tables", async () => {
    dir = mkdtempSync(join(tmpdir(), "recommendo-cache-"));
    const url = `file:${join(dir, "cache.db")}`;
    const old = createClient({ url });
    await old.executeMultiple(`
      CREATE TABLE tmdb_watch_providers_v1 (tmdb_id integer NOT NULL, region text NOT NULL,
        link text, offers text NOT NULL, fetched_at integer NOT NULL,
        PRIMARY KEY (tmdb_id, region));
      CREATE TABLE motn_links_v1 (tmdb_id integer NOT NULL, region text NOT NULL,
        options text NOT NULL, service_ids text NOT NULL, fetched_at integer NOT NULL,
        PRIMARY KEY (tmdb_id, region));
      CREATE TABLE tmdb_show_details_v1 (tmdb_id integer PRIMARY KEY NOT NULL,
        genres text NOT NULL, status text, fetched_at integer NOT NULL);
      INSERT INTO tmdb_watch_providers_v1 VALUES (87108, 'AU', NULL, '[]', 1767225600000);
      INSERT INTO motn_links_v1 VALUES (87108, 'AU', '[]', '["hbo-max"]', 1767225600000);
      INSERT INTO tmdb_show_details_v1 VALUES (87108, '["Drama"]', 'Ended', 1767225600000);
    `);
    old.close();

    const cache = await openCacheDb(url);

    const fetchedAt = new Date(Date.UTC(2026, 0, 1));
    expect(await cache.select().from(tmdbWatchProviders)).toEqual([
      { kind: "tv", tmdbId: 87108, region: "AU", link: null, offers: [], fetchedAt },
    ]);
    expect(await cache.select().from(motnLinks)).toEqual([
      { kind: "tv", tmdbId: 87108, region: "AU", options: [], serviceIds: ["hbo-max"], fetchedAt },
    ]);
    expect(await cache.select().from(tmdbContentDetails)).toEqual([
      { kind: "tv", tmdbId: 87108, genres: ["Drama"], status: "Ended", fetchedAt },
    ]);
    const check = createClient({ url });
    const tables = await check.execute(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name LIKE '%_v1'",
    );
    check.close();
    expect(tables.rows).toEqual([]);
  });
});
