// Each primary source end to end: link → page metadata → TMDB search → merged details.
// Page metadata is what unfurl returned from the real page on 2026-12-07; TMDB results are fakes
// that deliberately disagree with the page so the tests show which side wins.
import { describe, expect, it } from "vitest";
import type { UnfurlMetadata } from "../unfurl/unfurl";
import type { TmdbContent } from "./client";
import { mergeContent } from "./merge";
import { resolveContent, type TmdbContentLookup } from "./resolve";

const tmdbShow = (tmdbId: number, name: string, releaseDate: string): TmdbContent => ({
  kind: "tv",
  tmdbId,
  name,
  originalName: name,
  overview: `TMDB overview of ${name}.`,
  posterUrl: `https://image.tmdb.org/t/p/w342/${tmdbId}.jpg`,
  releaseDate,
  tmdbUrl: `https://www.themoviedb.org/tv/${tmdbId}`,
});

const TMDB_SEARCH: Record<string, TmdbContent[]> = {
  "Stranger Things": [tmdbShow(66732, "Stranger Things", "2016-07-15")],
  Severance: [tmdbShow(95396, "Severance", "2022-02-17")],
  "The Boys": [tmdbShow(76479, "The Boys", "2019-07-25")],
  Bump: [tmdbShow(97180, "Bump", "2021-01-01")],
  Bluey: [tmdbShow(82728, "Bluey", "2018-10-01")],
  "The Last of Us": [tmdbShow(100088, "The Last of Us", "2023-01-15")],
};

const page = (fields: Partial<UnfurlMetadata> & { url: string }): UnfurlMetadata => ({
  canonicalUrl: null,
  title: null,
  description: null,
  imageUrl: null,
  siteName: null,
  type: null,
  ...fields,
});

const PAGES: Record<string, UnfurlMetadata> = {
  "https://www.netflix.com/title/80057281": page({
    url: "https://www.netflix.com/au/title/80057281",
    canonicalUrl: "https://www.netflix.com/au/title/80057281",
    title: "Watch Stranger Things | Netflix Official Site",
    description:
      "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
    imageUrl:
      "https://occ-0-4261-2567.1.nflxso.net/dnm/api/v6/6AYY37jfdO6hpXcMjf9Yu5cnmO0/AAAABUdHNHCAiXZtbCcAbmVIQk8l1aWwFQsT_6afx74YQpLfbl06Xbxf_wbdIHqBOLODMHBgzx7_aducu-95uk5xRIqZtEreowXVUBt3.jpg?r=eb2",
  }),
  "https://tv.apple.com/us/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx": page({
    url: "https://tv.apple.com/us/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx",
    title: "Watch Severance - Show - Apple TV",
    description:
      "Watch the thriller Severance, winner of two Emmy® awards starring Adam Scott, Britt Lower, and Patricia Arquette. Streaming on Apple TV.",
    imageUrl: "https://is1-ssl.mzstatic.com/image/thumb/yLaIuyo68a7gtcjngkHQiQ/1200x675.jpg",
    siteName: "Apple TV",
    type: "Show",
  }),
  "https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F": page({
    url: "https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F",
    title: "Prime Video: The Boys - Season 1",
    description:
      "THE BOYS is an irreverent take on what happens when superheroes, who are as popular as celebrities, as influential as politicians and as revered as Gods, abuse their superpowers rather than use them for good.",
    imageUrl:
      "https://m.media-amazon.com/images/S/pv-target-images/df1ffa967958ef4dd1d5794d239efd1c0273c02342042f50faad3cd22bc27025.jpg",
  }),
  "https://www.stan.com.au/watch/bump": page({
    url: "https://www.stan.com.au/watch/bump",
    title: "Watch Bump TV Show | Every Episode | Stan Originals",
    description:
      "Watch Seasons 1-5 of the sharply funny and fast-paced relationship drama TV series Bump, only on Stan.",
    siteName: "Stan.",
    type: "article",
  }),
  "https://iview.abc.net.au/show/bluey": page({
    url: "https://iview.abc.net.au/show/bluey",
    title: "Bluey",
    description:
      "Bluey is an inexhaustible six year-old Blue Heeler dog, who loves to play and turns everyday family life into extraordinary adventures.",
    imageUrl: "https://cdn.iview.abc.net.au/thumbs/1200/ch/CH1702Q_60753d79d7c4d_1920.jpg",
    siteName: "ABC iview",
    type: "video.tv_show",
  }),
  "https://www.hbomax.com/au/en/shows/last-of-us/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a": page({
    url: "https://www.hbomax.com/au/en/show/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a",
    title: "Watch The Last of Us | HBO Max",
    description:
      "Watch The Last of Us on HBO Max. After a global pandemic destroys civilization, a hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope.",
    imageUrl:
      "https://beam-images.warnermediacdn.com/BEAM_LWM_DELIVERABLES/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a/ee33a145-b784-4b28-91da-f892f45b0fde?w=500",
    siteName: "HBO Max",
    type: "video.tv_show",
  }),
  "https://www.justwatch.com/us/tv-show/severance": page({
    url: "https://www.justwatch.com/us/tv-show/severance",
    title: "Severance - watch tv show streaming online",
    description:
      'Find out how and where to watch "Severance" online on Netflix, Prime Video, and Disney+ today – including 4K and free options.',
    imageUrl: "https://images.justwatch.com/poster/324479701/s718/severance.jpg",
    siteName: "JustWatch",
    type: "video.tv_show",
  }),
};

const tmdb: TmdbContentLookup = {
  search: async (query) => TMDB_SEARCH[query] ?? [],
  getContent: async () => undefined,
  findByImdbId: async () => undefined,
};

const unfurl = async (url: string) => {
  const metadata = PAGES[url];
  return metadata
    ? { ok: true as const, metadata }
    : { ok: false as const, error: "http_error" as const, status: 404 };
};

/** What the "Fetch details" flow will show: the source and the top match merged with the page. */
async function lookUp(url: string) {
  const result = await resolveContent(url, { tmdb, unfurl });
  if (!result.ok) return result;
  return {
    query: result.query,
    primarySource: result.primarySource,
    details: mergeContent(result.candidates[0], result.page, result.primarySource),
  };
}

describe("primary sources: page details win over TMDB, TMDB fills gaps", () => {
  it("Netflix", async () => {
    expect(await lookUp("https://www.netflix.com/title/80057281")).toEqual({
      query: "Stranger Things",
      primarySource: { id: "netflix", name: "Netflix" },
      details: {
        title: "Stranger Things",
        overview:
          "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
        overviewChoices: [
          {
            from: "page",
            text: "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
          },
          { from: "tmdb", text: "TMDB overview of Stranger Things." },
        ],
        imageUrl:
          "https://occ-0-4261-2567.1.nflxso.net/dnm/api/v6/6AYY37jfdO6hpXcMjf9Yu5cnmO0/AAAABUdHNHCAiXZtbCcAbmVIQk8l1aWwFQsT_6afx74YQpLfbl06Xbxf_wbdIHqBOLODMHBgzx7_aducu-95uk5xRIqZtEreowXVUBt3.jpg?r=eb2",
        releaseDate: "2016-07-15",
        kind: "tv",
        tmdbId: 66732,
        tmdbUrl: "https://www.themoviedb.org/tv/66732",
        from: { title: "page", overview: "page", imageUrl: "page" },
      },
    });
  });

  it("Apple TV", async () => {
    expect(
      await lookUp("https://tv.apple.com/us/show/severance/umc.cmc.1srk2goyh2q2zdxcx605w8vtx"),
    ).toEqual({
      query: "Severance",
      primarySource: { id: "apple-tv", name: "Apple TV" },
      details: {
        title: "Severance",
        overview:
          "Watch the thriller Severance, winner of two Emmy® awards starring Adam Scott, Britt Lower, and Patricia Arquette. Streaming on Apple TV.",
        overviewChoices: [
          {
            from: "page",
            text: "Watch the thriller Severance, winner of two Emmy® awards starring Adam Scott, Britt Lower, and Patricia Arquette. Streaming on Apple TV.",
          },
          { from: "tmdb", text: "TMDB overview of Severance." },
        ],
        imageUrl: "https://is1-ssl.mzstatic.com/image/thumb/yLaIuyo68a7gtcjngkHQiQ/1200x675.jpg",
        releaseDate: "2022-02-17",
        kind: "tv",
        tmdbId: 95396,
        tmdbUrl: "https://www.themoviedb.org/tv/95396",
        from: { title: "page", overview: "page", imageUrl: "page" },
      },
    });
  });

  it("Prime Video", async () => {
    expect(await lookUp("https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F")).toEqual({
      query: "The Boys",
      primarySource: { id: "prime-video", name: "Prime Video" },
      details: {
        title: "The Boys",
        overview:
          "THE BOYS is an irreverent take on what happens when superheroes, who are as popular as celebrities, as influential as politicians and as revered as Gods, abuse their superpowers rather than use them for good.",
        overviewChoices: [
          {
            from: "page",
            text: "THE BOYS is an irreverent take on what happens when superheroes, who are as popular as celebrities, as influential as politicians and as revered as Gods, abuse their superpowers rather than use them for good.",
          },
          { from: "tmdb", text: "TMDB overview of The Boys." },
        ],
        imageUrl:
          "https://m.media-amazon.com/images/S/pv-target-images/df1ffa967958ef4dd1d5794d239efd1c0273c02342042f50faad3cd22bc27025.jpg",
        releaseDate: "2019-07-25",
        kind: "tv",
        tmdbId: 76479,
        tmdbUrl: "https://www.themoviedb.org/tv/76479",
        from: { title: "page", overview: "page", imageUrl: "page" },
      },
    });
  });

  it("Stan (no image on the page, so TMDB's poster is used)", async () => {
    expect(await lookUp("https://www.stan.com.au/watch/bump")).toEqual({
      query: "Bump",
      primarySource: { id: "stan", name: "Stan" },
      details: {
        title: "Bump",
        overview:
          "Watch Seasons 1-5 of the sharply funny and fast-paced relationship drama TV series Bump, only on Stan.",
        overviewChoices: [
          {
            from: "page",
            text: "Watch Seasons 1-5 of the sharply funny and fast-paced relationship drama TV series Bump, only on Stan.",
          },
          { from: "tmdb", text: "TMDB overview of Bump." },
        ],
        imageUrl: "https://image.tmdb.org/t/p/w342/97180.jpg",
        releaseDate: "2021-01-01",
        kind: "tv",
        tmdbId: 97180,
        tmdbUrl: "https://www.themoviedb.org/tv/97180",
        from: { title: "page", overview: "page", imageUrl: "tmdb" },
      },
    });
  });

  it("ABC iview", async () => {
    expect(await lookUp("https://iview.abc.net.au/show/bluey")).toEqual({
      query: "Bluey",
      primarySource: { id: "abc-iview", name: "ABC iview" },
      details: {
        title: "Bluey",
        overview:
          "Bluey is an inexhaustible six year-old Blue Heeler dog, who loves to play and turns everyday family life into extraordinary adventures.",
        overviewChoices: [
          {
            from: "page",
            text: "Bluey is an inexhaustible six year-old Blue Heeler dog, who loves to play and turns everyday family life into extraordinary adventures.",
          },
          { from: "tmdb", text: "TMDB overview of Bluey." },
        ],
        imageUrl: "https://cdn.iview.abc.net.au/thumbs/1200/ch/CH1702Q_60753d79d7c4d_1920.jpg",
        releaseDate: "2018-10-01",
        kind: "tv",
        tmdbId: 82728,
        tmdbUrl: "https://www.themoviedb.org/tv/82728",
        from: { title: "page", overview: "page", imageUrl: "page" },
      },
    });
  });

  it("HBO Max", async () => {
    expect(
      await lookUp(
        "https://www.hbomax.com/au/en/shows/last-of-us/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a",
      ),
    ).toEqual({
      query: "The Last of Us",
      primarySource: { id: "hbo-max", name: "HBO Max" },
      details: {
        title: "The Last of Us",
        overview:
          "Watch The Last of Us on HBO Max. After a global pandemic destroys civilization, a hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope.",
        overviewChoices: [
          {
            from: "page",
            text: "Watch The Last of Us on HBO Max. After a global pandemic destroys civilization, a hardened survivor takes charge of a 14-year-old girl who may be humanity's last hope.",
          },
          { from: "tmdb", text: "TMDB overview of The Last of Us." },
        ],
        imageUrl:
          "https://beam-images.warnermediacdn.com/BEAM_LWM_DELIVERABLES/93ba22b1-833e-47ba-ae94-8ee7b9eefa9a/ee33a145-b784-4b28-91da-f892f45b0fde?w=500",
        releaseDate: "2023-01-15",
        kind: "tv",
        tmdbId: 100088,
        tmdbUrl: "https://www.themoviedb.org/tv/100088",
        from: { title: "page", overview: "page", imageUrl: "page" },
      },
    });
  });
});

describe("other sources", () => {
  it("prefers TMDB over a non-primary page", async () => {
    expect(await lookUp("https://www.justwatch.com/us/tv-show/severance")).toEqual({
      query: "Severance",
      primarySource: null,
      details: {
        title: "Severance",
        overview: "TMDB overview of Severance.",
        overviewChoices: [
          { from: "tmdb", text: "TMDB overview of Severance." },
          {
            from: "page",
            text: 'Find out how and where to watch "Severance" online on Netflix, Prime Video, and Disney+ today – including 4K and free options.',
          },
        ],
        imageUrl: "https://image.tmdb.org/t/p/w342/95396.jpg",
        releaseDate: "2022-02-17",
        kind: "tv",
        tmdbId: 95396,
        tmdbUrl: "https://www.themoviedb.org/tv/95396",
        from: { title: "tmdb", overview: "tmdb", imageUrl: "tmdb" },
      },
    });
  });
});

describe("mergeContent", () => {
  const netflixPage = PAGES["https://www.netflix.com/title/80057281"] ?? null;

  it("uses the page alone when TMDB has no match", () => {
    expect(mergeContent(undefined, netflixPage, { id: "netflix", name: "Netflix" })).toEqual({
      title: "Stranger Things",
      overview:
        "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
      overviewChoices: [
        {
          from: "page",
          text: "When a young boy vanishes, a small town uncovers a mystery involving secret experiments, terrifying supernatural forces and one strange little girl.",
        },
      ],
      imageUrl:
        "https://occ-0-4261-2567.1.nflxso.net/dnm/api/v6/6AYY37jfdO6hpXcMjf9Yu5cnmO0/AAAABUdHNHCAiXZtbCcAbmVIQk8l1aWwFQsT_6afx74YQpLfbl06Xbxf_wbdIHqBOLODMHBgzx7_aducu-95uk5xRIqZtEreowXVUBt3.jpg?r=eb2",
      releaseDate: null,
      kind: null,
      tmdbId: null,
      tmdbUrl: null,
      from: { title: "page", overview: "page", imageUrl: "page" },
    });
  });

  it("uses TMDB alone when there is no page", () => {
    expect(mergeContent(tmdbShow(95396, "Severance", "2022-02-17"), null, null)).toEqual({
      title: "Severance",
      overview: "TMDB overview of Severance.",
      overviewChoices: [{ from: "tmdb", text: "TMDB overview of Severance." }],
      imageUrl: "https://image.tmdb.org/t/p/w342/95396.jpg",
      releaseDate: "2022-02-17",
      kind: "tv",
      tmdbId: 95396,
      tmdbUrl: "https://www.themoviedb.org/tv/95396",
      from: { title: "tmdb", overview: "tmdb", imageUrl: "tmdb" },
    });
  });

  it("returns undefined when neither has a title", () => {
    expect(
      mergeContent(undefined, page({ url: "https://www.netflix.com/" }), null),
    ).toBeUndefined();
  });
});
