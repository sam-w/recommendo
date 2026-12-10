import { describe, expect, it } from "vitest";
import type { UnfurlResult } from "../unfurl/unfurl";
import type { TmdbContent } from "./client";
import type { TmdbContentLookup } from "./resolve";
import { lookUpContent, lookUpTmdbDescription } from "./lookup";

const silo: TmdbContent = {
  kind: "tv",
  tmdbId: 125988,
  name: "Silo",
  originalName: "Silo",
  overview: "In a ruined and toxic future, thousands live in a giant silo deep underground.",
  posterUrl: "https://image.tmdb.org/t/p/w342/silo.jpg",
  releaseDate: "2023-05-04",
  tmdbUrl: "https://www.themoviedb.org/tv/125988",
};

const siloAnimated: TmdbContent = {
  kind: "tv",
  tmdbId: 300001,
  name: "Silo Stories",
  originalName: "Silo Stories",
  overview: null,
  posterUrl: null,
  releaseDate: null,
  tmdbUrl: "https://www.themoviedb.org/tv/300001",
};

const appleTvPage: UnfurlResult = {
  ok: true,
  metadata: {
    url: "https://tv.apple.com/au/show/silo/umc.cmc.3yksgc857px0k0rqe5zd4jice",
    canonicalUrl: null,
    title: "Silo - Apple TV",
    description: "Watch Silo on Apple TV.",
    imageUrl: "https://is1-ssl.mzstatic.com/silo.jpg",
    siteName: "Apple TV",
    type: "video.tv_show",
  },
};

function deps(
  candidates: TmdbContent[],
  page: UnfurlResult = { ok: false, error: "fetch_failed" },
) {
  const tmdb: TmdbContentLookup = {
    search: async () => candidates,
    getContent: async () => undefined,
    findByImdbId: async () => undefined,
  };
  return { tmdb, unfurl: async () => page };
}

describe("lookUpContent", () => {
  it("offers each TMDB match for typed text, with no link", async () => {
    expect(await lookUpContent("silo", deps([silo, siloAnimated]))).toEqual({
      ok: true,
      url: null,
      choices: [
        {
          tmdb: silo,
          details: {
            title: "Silo",
            overview:
              "In a ruined and toxic future, thousands live in a giant silo deep underground.",
            overviewChoices: [
              {
                from: "tmdb",
                text: "In a ruined and toxic future, thousands live in a giant silo deep underground.",
              },
            ],
            imageUrl: "https://image.tmdb.org/t/p/w342/silo.jpg",
            releaseDate: "2023-05-04",
            kind: "tv",
            tmdbId: 125988,
            tmdbUrl: "https://www.themoviedb.org/tv/125988",
            from: { title: "tmdb", overview: "tmdb", imageUrl: "tmdb" },
          },
        },
        {
          tmdb: siloAnimated,
          details: {
            title: "Silo Stories",
            overview: null,
            overviewChoices: [],
            imageUrl: null,
            releaseDate: null,
            kind: "tv",
            tmdbId: 300001,
            tmdbUrl: "https://www.themoviedb.org/tv/300001",
            from: { title: "tmdb", overview: null, imageUrl: null },
          },
        },
      ],
    });
  });

  it("keeps the pasted link and merges each match with a primary source's page", async () => {
    const result = await lookUpContent(
      " https://tv.apple.com/au/show/silo/umc.cmc.3yksgc857px0k0rqe5zd4jice ",
      deps([silo, siloAnimated], appleTvPage),
    );

    expect(result.ok && result.url).toBe(
      "https://tv.apple.com/au/show/silo/umc.cmc.3yksgc857px0k0rqe5zd4jice",
    );
    // The page's title wins for every match, so the TMDB name tells them apart.
    expect(
      result.ok &&
        result.choices.map(({ tmdb, details }) => [tmdb?.name, details.title, details.overview]),
    ).toEqual([
      ["Silo", "Silo", "Watch Silo on Apple TV."],
      ["Silo Stories", "Silo", "Watch Silo on Apple TV."],
    ]);
  });

  it("offers the page's own details when TMDB has no match", async () => {
    const result = await lookUpContent(
      "https://tv.apple.com/au/show/silo/umc.cmc.3yksgc857px0k0rqe5zd4jice",
      deps([], appleTvPage),
    );

    expect(result.ok && result.choices).toEqual([
      {
        tmdb: null,
        details: {
          title: "Silo",
          overview: "Watch Silo on Apple TV.",
          overviewChoices: [{ from: "page", text: "Watch Silo on Apple TV." }],
          imageUrl: "https://is1-ssl.mzstatic.com/silo.jpg",
          releaseDate: null,
          kind: null,
          tmdbId: null,
          tmdbUrl: null,
          from: { title: "page", overview: "page", imageUrl: "page" },
        },
      },
    ]);
  });

  it("offers nothing when neither TMDB nor the page has the title", async () => {
    expect(await lookUpContent("no such show", deps([]))).toEqual({
      ok: true,
      url: null,
      choices: [],
    });
  });

  it("passes resolver errors through", async () => {
    expect(await lookUpContent("   ", deps([silo]))).toEqual({ ok: false, error: "empty" });
  });
});

describe("lookUpTmdbDescription", () => {
  /** Knows only Silo, as a series. */
  const tmdb = {
    getContent: async (kind: string, id: number) =>
      kind === "tv" && id === silo.tmdbId ? silo : undefined,
  };

  it("gives TMDB's description", async () => {
    expect(await lookUpTmdbDescription("tv", 125988, tmdb)).toEqual({
      ok: true,
      text: "In a ruined and toxic future, thousands live in a giant silo deep underground.",
    });
  });

  it("asks TMDB for the item's own kind", async () => {
    // Silo's id as a movie is some other title, which this TMDB doesn't know.
    expect(await lookUpTmdbDescription("movie", 125988, tmdb)).toEqual({ ok: true, text: null });
  });

  it("reports TMDB failures", async () => {
    const down = {
      getContent: async () => {
        throw new Error("TMDB is down");
      },
    };

    expect(await lookUpTmdbDescription("tv", 125988, down)).toEqual({
      ok: false,
      error: "tmdb_unavailable",
    });
  });
});
