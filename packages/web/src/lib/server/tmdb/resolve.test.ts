import { describe, expect, it } from "vitest";
import type { UnfurlResult } from "../unfurl/unfurl";
import type { TmdbShow } from "./client";
import { resolveShow, titleFromPage, titleFromSlug, type TmdbShowLookup } from "./resolve";

const show = (tmdbId: number, name: string): TmdbShow => ({
  tmdbId,
  name,
  originalName: name,
  overview: null,
  posterUrl: null,
  firstAirDate: null,
  tmdbUrl: `https://www.themoviedb.org/tv/${tmdbId}`,
});

/** A TMDB client that records calls; search returns one show named after the query. */
function fakeDeps(
  pages: Record<string, UnfurlResult> = {},
  overrides: Partial<TmdbShowLookup> = {},
) {
  const calls: string[] = [];
  const tmdb: TmdbShowLookup = {
    searchTv: async (query) => {
      calls.push(`searchTv ${query}`);
      return [show(1, query)];
    },
    getTv: async (tmdbId) => {
      calls.push(`getTv ${tmdbId}`);
      return tmdbId === 95396 ? show(95396, "Severance") : undefined;
    },
    findByImdbId: async (imdbId) => {
      calls.push(`findByImdbId ${imdbId}`);
      return imdbId === "tt11280740" ? show(95396, "Severance") : undefined;
    },
    ...overrides,
  };
  const unfurl = async (url: string): Promise<UnfurlResult> => {
    calls.push(`unfurl ${url}`);
    return pages[url] ?? { ok: false, error: "http_error", status: 403 };
  };
  return { deps: { tmdb, unfurl }, calls };
}

const page = (url: string, title: string | null): UnfurlResult => ({
  ok: true,
  metadata: {
    url,
    canonicalUrl: null,
    title,
    description: null,
    imageUrl: null,
    siteName: null,
    type: null,
  },
});

describe("resolveShow", () => {
  it("searches typed text as-is", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveShow("  slow horses ", deps)).toEqual({
      ok: true,
      source: "text",
      query: "slow horses",
      page: null,
      primarySource: null,
      candidates: [show(1, "slow horses")],
    });
    expect(calls).toEqual(["searchTv slow horses"]);
  });

  it("looks up a TMDB link by id without fetching the page", async () => {
    const { deps, calls } = fakeDeps();

    expect(
      await resolveShow("https://www.themoviedb.org/tv/95396-severance?language=en", deps),
    ).toEqual({
      ok: true,
      source: "tmdb_link",
      query: "95396",
      page: null,
      primarySource: null,
      candidates: [show(95396, "Severance")],
    });
    expect(calls).toEqual(["getTv 95396"]);
  });

  it.each([
    "https://www.imdb.com/title/tt11280740/",
    "https://m.imdb.com/title/tt11280740/?ref_=share",
    "https://www.imdb.com/de/title/tt11280740/episodes",
  ])("looks up IMDb link %s by IMDb id", async (url) => {
    const { deps, calls } = fakeDeps();

    expect(await resolveShow(url, deps)).toEqual({
      ok: true,
      source: "imdb_link",
      query: "tt11280740",
      page: null,
      primarySource: null,
      candidates: [show(95396, "Severance")],
    });
    expect(calls).toEqual(["findByImdbId tt11280740"]);
  });

  it("returns no candidates for an IMDb id that is not a TV show", async () => {
    const { deps } = fakeDeps();

    expect(await resolveShow("https://www.imdb.com/title/tt0111161/", deps)).toEqual({
      ok: true,
      source: "imdb_link",
      query: "tt0111161",
      page: null,
      primarySource: null,
      candidates: [],
    });
  });

  it("searches the cleaned-up page title of other links", async () => {
    const { deps, calls } = fakeDeps({
      "https://www.netflix.com/title/80057281": page(
        "https://www.netflix.com/au/title/80057281",
        "Watch Stranger Things | Netflix Official Site",
      ),
    });

    expect(await resolveShow("https://www.netflix.com/title/80057281", deps)).toEqual({
      ok: true,
      source: "page_title",
      query: "Stranger Things",
      page: {
        url: "https://www.netflix.com/au/title/80057281",
        canonicalUrl: null,
        title: "Watch Stranger Things | Netflix Official Site",
        description: null,
        imageUrl: null,
        siteName: null,
        type: null,
      },
      primarySource: { id: "netflix", name: "Netflix" },
      candidates: [show(1, "Stranger Things")],
    });
    expect(calls).toEqual([
      "unfurl https://www.netflix.com/title/80057281",
      "searchTv Stranger Things",
    ]);
  });

  it("falls back to the URL slug when the page can't be read", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveShow("https://trakt.tv/shows/the-bear", deps)).toEqual({
      ok: true,
      source: "url_slug",
      query: "the bear",
      page: null,
      primarySource: null,
      candidates: [show(1, "the bear")],
    });
    expect(calls).toEqual(["unfurl https://trakt.tv/shows/the-bear", "searchTv the bear"]);
  });

  it("gives up on an unreadable link with no usable slug", async () => {
    const { deps } = fakeDeps();

    expect(await resolveShow("https://tv.example/watch/12345", deps)).toEqual({
      ok: false,
      error: "unreadable_link",
    });
  });

  it("reports TMDB failures", async () => {
    const { deps } = fakeDeps(
      {},
      {
        searchTv: async () => {
          throw new Error("TMDB request failed with status 503");
        },
      },
    );

    expect(await resolveShow("severance", deps)).toEqual({ ok: false, error: "tmdb_unavailable" });
  });

  it("rejects empty input", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveShow("   ", deps)).toEqual({ ok: false, error: "empty" });
    expect(calls).toEqual([]);
  });
});

describe("titleFromPage", () => {
  it.each([
    ["Watch Stranger Things | Netflix Official Site", "Stranger Things"],
    ["Severance - watch tv show streaming online", "Severance"],
    ["Severance | Rotten Tomatoes", "Severance"],
    ["Severance (TV series) - Wikipedia", "Severance"],
    ["Severance (TV Series 2022– ) ⭐ 8.7 | Drama, Mystery, Sci-Fi", "Severance"],
    ["Spider-Man: The Animated Series", "Spider-Man: The Animated Series"],
    ["Shōgun – FX on Hulu", "Shōgun"],
    ["Watch Severance - Show - Apple TV", "Severance"],
    ["Prime Video: The Boys - Season 1", "The Boys"],
    ["Watch Bump TV Show | Every Episode | Stan Originals", "Bump"],
    ["Watch The Last of Us | HBO Max", "The Last of Us"],
    ["Bluey", "Bluey"],
    ["", undefined],
    [null, undefined],
  ])("%j → %j", (title, expected) => {
    expect(titleFromPage(title)).toBe(expected);
  });
});

describe("titleFromSlug", () => {
  it.each([
    ["https://www.justwatch.com/us/tv-show/the-bear", "the bear"],
    ["https://www.themoviedb.org/tv/95396-severance", "severance"],
    ["https://trakt.tv/shows/slow_horses/", "slow horses"],
    ["https://www.netflix.com/title/80057281", undefined],
    ["https://tv.example/", undefined],
  ])("%s → %j", (url, expected) => {
    expect(titleFromSlug(new URL(url))).toBe(expected);
  });
});
