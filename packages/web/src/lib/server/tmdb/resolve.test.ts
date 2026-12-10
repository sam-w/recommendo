import { describe, expect, it } from "vitest";
import type { ContentKind } from "../../content";
import type { UnfurlResult } from "../unfurl/unfurl";
import type { TmdbContent } from "./client";
import { resolveContent, titleFromPage, titleFromSlug, type TmdbContentLookup } from "./resolve";

const tmdbContent = (tmdbId: number, name: string, kind: ContentKind = "tv"): TmdbContent => ({
  kind,
  tmdbId,
  name,
  originalName: name,
  overview: null,
  posterUrl: null,
  releaseDate: null,
  tmdbUrl: `https://www.themoviedb.org/${kind}/${tmdbId}`,
});

/** A TMDB client that records calls; search returns one title named after the query. */
function fakeDeps(
  pages: Record<string, UnfurlResult> = {},
  overrides: Partial<TmdbContentLookup> = {},
) {
  const calls: string[] = [];
  const tmdb: TmdbContentLookup = {
    search: async (query) => {
      calls.push(`search ${query}`);
      return [tmdbContent(1, query)];
    },
    getContent: async (kind, tmdbId) => {
      calls.push(`getContent ${kind} ${tmdbId}`);
      if (kind === "tv" && tmdbId === 95396) return tmdbContent(95396, "Severance");
      if (kind === "movie" && tmdbId === 438631) return tmdbContent(438631, "Dune", "movie");
      return undefined;
    },
    findByImdbId: async (imdbId) => {
      calls.push(`findByImdbId ${imdbId}`);
      if (imdbId === "tt11280740") return tmdbContent(95396, "Severance");
      if (imdbId === "tt1160419") return tmdbContent(438631, "Dune", "movie");
      return undefined;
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

describe("resolveContent", () => {
  it("searches typed text as-is", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveContent("  slow horses ", deps)).toEqual({
      ok: true,
      source: "text",
      query: "slow horses",
      page: null,
      primarySource: null,
      candidates: [tmdbContent(1, "slow horses")],
    });
    expect(calls).toEqual(["search slow horses"]);
  });

  it("looks up a TMDB link by id without fetching the page", async () => {
    const { deps, calls } = fakeDeps();

    expect(
      await resolveContent("https://www.themoviedb.org/tv/95396-severance?language=en", deps),
    ).toEqual({
      ok: true,
      source: "tmdb_link",
      query: "95396",
      page: null,
      primarySource: null,
      candidates: [tmdbContent(95396, "Severance")],
    });
    expect(calls).toEqual(["getContent tv 95396"]);
  });

  it("looks up a TMDB movie link by id", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveContent("https://www.themoviedb.org/movie/438631-dune", deps)).toEqual({
      ok: true,
      source: "tmdb_link",
      query: "438631",
      page: null,
      primarySource: null,
      candidates: [tmdbContent(438631, "Dune", "movie")],
    });
    expect(calls).toEqual(["getContent movie 438631"]);
  });

  it.each([
    "https://www.imdb.com/title/tt11280740/",
    "https://m.imdb.com/title/tt11280740/?ref_=share",
    "https://www.imdb.com/de/title/tt11280740/episodes",
  ])("looks up IMDb link %s by IMDb id", async (url) => {
    const { deps, calls } = fakeDeps();

    expect(await resolveContent(url, deps)).toEqual({
      ok: true,
      source: "imdb_link",
      query: "tt11280740",
      page: null,
      primarySource: null,
      candidates: [tmdbContent(95396, "Severance")],
    });
    expect(calls).toEqual(["findByImdbId tt11280740"]);
  });

  it("looks up a movie's IMDb link", async () => {
    const { deps } = fakeDeps();

    expect(await resolveContent("https://www.imdb.com/title/tt1160419/", deps)).toEqual({
      ok: true,
      source: "imdb_link",
      query: "tt1160419",
      page: null,
      primarySource: null,
      candidates: [tmdbContent(438631, "Dune", "movie")],
    });
  });

  it("returns no candidates for an IMDb id TMDB doesn't know", async () => {
    const { deps } = fakeDeps();

    expect(await resolveContent("https://www.imdb.com/title/tt0000001/", deps)).toEqual({
      ok: true,
      source: "imdb_link",
      query: "tt0000001",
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

    expect(await resolveContent("https://www.netflix.com/title/80057281", deps)).toEqual({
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
      candidates: [tmdbContent(1, "Stranger Things")],
    });
    expect(calls).toEqual([
      "unfurl https://www.netflix.com/title/80057281",
      "search Stranger Things",
    ]);
  });

  it("falls back to the URL slug when the page can't be read", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveContent("https://trakt.tv/shows/the-bear", deps)).toEqual({
      ok: true,
      source: "url_slug",
      query: "the bear",
      page: null,
      primarySource: null,
      candidates: [tmdbContent(1, "the bear")],
    });
    expect(calls).toEqual(["unfurl https://trakt.tv/shows/the-bear", "search the bear"]);
  });

  it("gives up on an unreadable link with no usable slug", async () => {
    const { deps } = fakeDeps();

    expect(await resolveContent("https://tv.example/watch/12345", deps)).toEqual({
      ok: false,
      error: "unreadable_link",
    });
  });

  it("reports TMDB failures", async () => {
    const { deps } = fakeDeps(
      {},
      {
        search: async () => {
          throw new Error("TMDB request failed with status 503");
        },
      },
    );

    expect(await resolveContent("severance", deps)).toEqual({
      ok: false,
      error: "tmdb_unavailable",
    });
  });

  it("rejects empty input", async () => {
    const { deps, calls } = fakeDeps();

    expect(await resolveContent("   ", deps)).toEqual({ ok: false, error: "empty" });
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
