import { describe, expect, it } from "vitest";
import type { UnfurlResult } from "../unfurl/unfurl";
import type { TmdbContent } from "./client";
import type { TmdbContentLookup } from "./resolve";
import { lookUpDescriptions, lookUpContent } from "./lookup";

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

/** Knows only Silo on TMDB; records the links it unfurls. */
function descriptionDeps(page: UnfurlResult = { ok: false, error: "fetch_failed" }) {
  const requested: string[] = [];
  const tmdb: TmdbContentLookup = {
    search: async () => [],
    getContent: async (kind, id) => (kind === "tv" && id === silo.tmdbId ? silo : undefined),
    findByImdbId: async () => undefined,
  };
  const unfurl = async (url: string) => {
    requested.push(url);
    return page;
  };
  return { lookupDeps: { tmdb, unfurl }, requested };
}

describe("lookUpDescriptions", () => {
  const appleTvUrl = "https://tv.apple.com/au/show/silo/umc.cmc.3yksgc857px0k0rqe5zd4jice";

  it("offers a primary source's page description first, then TMDB's", async () => {
    const { lookupDeps } = descriptionDeps(appleTvPage);

    expect(
      await lookUpDescriptions({ url: appleTvUrl, kind: "tv", tmdbId: 125988 }, lookupDeps),
    ).toEqual({
      ok: true,
      choices: [
        { from: "page", text: "Watch Silo on Apple TV." },
        {
          from: "tmdb",
          text: "In a ruined and toxic future, thousands live in a giant silo deep underground.",
        },
      ],
    });
  });

  it("offers TMDB's description when the title has no link", async () => {
    const { lookupDeps, requested } = descriptionDeps();

    expect(await lookUpDescriptions({ url: null, kind: "tv", tmdbId: 125988 }, lookupDeps)).toEqual(
      {
        ok: true,
        choices: [
          {
            from: "tmdb",
            text: "In a ruined and toxic future, thousands live in a giant silo deep underground.",
          },
        ],
      },
    );
    expect(requested).toEqual([]);
  });

  it("offers the page's description when the title has no TMDB id", async () => {
    const { lookupDeps } = descriptionDeps(appleTvPage);

    expect(
      await lookUpDescriptions({ url: appleTvUrl, kind: "tv", tmdbId: null }, lookupDeps),
    ).toEqual({
      ok: true,
      choices: [{ from: "page", text: "Watch Silo on Apple TV." }],
    });
  });

  it("asks TMDB for the item's own kind", async () => {
    const { lookupDeps } = descriptionDeps();

    // Silo's id as a movie is some other title, which this TMDB doesn't know.
    expect(
      await lookUpDescriptions({ url: null, kind: "movie", tmdbId: 125988 }, lookupDeps),
    ).toEqual({ ok: true, choices: [] });
  });

  it("offers nothing when neither source has the title", async () => {
    const { lookupDeps } = descriptionDeps();

    expect(
      await lookUpDescriptions({ url: appleTvUrl, kind: "tv", tmdbId: 999 }, lookupDeps),
    ).toEqual({
      ok: true,
      choices: [],
    });
  });

  it("reports TMDB failures", async () => {
    const { lookupDeps } = descriptionDeps(appleTvPage);
    lookupDeps.tmdb.getContent = async () => {
      throw new Error("TMDB is down");
    };

    expect(
      await lookUpDescriptions({ url: appleTvUrl, kind: "tv", tmdbId: 125988 }, lookupDeps),
    ).toEqual({
      ok: false,
      error: "tmdb_unavailable",
    });
  });
});
