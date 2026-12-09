import { describe, expect, it } from "vitest";
import { createTmdbClient, TmdbError } from "./client";

const severanceJson = {
  id: 95396,
  name: "Severance",
  original_name: "Severance",
  overview: "Mark leads a team of office workers whose memories have been surgically divided.",
  poster_path: "/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg",
  first_air_date: "2022-02-17",
  origin_country: ["US"],
};

const severance = {
  kind: "tv",
  tmdbId: 95396,
  name: "Severance",
  originalName: "Severance",
  overview: "Mark leads a team of office workers whose memories have been surgically divided.",
  posterUrl: "https://image.tmdb.org/t/p/w342/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg",
  releaseDate: "2022-02-17",
  tmdbUrl: "https://www.themoviedb.org/tv/95396",
};

const duneJson = {
  id: 438631,
  title: "Dune",
  original_title: "Dune",
  overview: "Paul Atreides, a brilliant and gifted young man born into a great destiny.",
  poster_path: "/d5NXSklXo0qyIYkgV94XAgMIckC.jpg",
  release_date: "2021-09-15",
};

const dune = {
  kind: "movie",
  tmdbId: 438631,
  name: "Dune",
  originalName: "Dune",
  overview: "Paul Atreides, a brilliant and gifted young man born into a great destiny.",
  posterUrl: "https://image.tmdb.org/t/p/w342/d5NXSklXo0qyIYkgV94XAgMIckC.jpg",
  releaseDate: "2021-09-15",
  tmdbUrl: "https://www.themoviedb.org/movie/438631",
};

/** Answers every request with `status` and `body`, recording the URLs and headers sent. */
function fakeClient(status: number, body: unknown) {
  const requests: { url: string; headers: Record<string, string> }[] = [];
  const client = createTmdbClient({
    token: "test-token",
    fetch: async (url, init) => {
      requests.push({ url, headers: init.headers });
      return { status, ok: status >= 200 && status < 300, json: async () => body };
    },
  });
  return { client, requests };
}

describe("search", () => {
  it("sends the query with the bearer token and maps TV and movie results in TMDB's order", async () => {
    const { client, requests } = fakeClient(200, {
      page: 1,
      results: [
        { ...duneJson, media_type: "movie" },
        { ...severanceJson, media_type: "tv" },
        {
          id: 1,
          media_type: "tv",
          name: "Severance Pay",
          original_name: "Severance Pay",
          overview: "",
          poster_path: null,
          first_air_date: "",
        },
      ],
    });

    expect(await client.search("severance")).toEqual([
      dune,
      severance,
      {
        kind: "tv",
        tmdbId: 1,
        name: "Severance Pay",
        originalName: "Severance Pay",
        overview: null,
        posterUrl: null,
        releaseDate: null,
        tmdbUrl: "https://www.themoviedb.org/tv/1",
      },
    ]);
    expect(requests).toEqual([
      {
        url: "https://api.themoviedb.org/3/search/multi?language=en-US&query=severance&include_adult=false&page=1",
        headers: { accept: "application/json", authorization: "Bearer test-token" },
      },
    ]);
  });

  it("leaves out people", async () => {
    const { client } = fakeClient(200, {
      results: [
        { id: 1, media_type: "person", name: "Adam Scott" },
        { ...severanceJson, media_type: "tv" },
      ],
    });

    expect(await client.search("adam scott")).toEqual([severance]);
  });

  it("returns at most 8 results and skips malformed ones", async () => {
    const results = [
      { id: "not-a-number", media_type: "tv", name: "Bad" },
      { id: 100, media_type: "movie", name: "A movie needs a title" },
      ...Array.from({ length: 9 }, (_, i) => ({ id: i, media_type: "tv", name: `Show ${i}` })),
    ];
    const { client } = fakeClient(200, { results });

    expect((await client.search("show")).map((show) => show.tmdbId)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7,
    ]);
  });

  it("throws TmdbError on a failed request", async () => {
    const { client } = fakeClient(401, { status_code: 7, status_message: "Invalid API key" });

    await expect(client.search("severance")).rejects.toThrow(new TmdbError(401));
  });
});

describe("getShow", () => {
  it("fetches a series by id", async () => {
    const { client, requests } = fakeClient(200, { ...severanceJson, number_of_seasons: 2 });

    expect(await client.getShow("tv", 95396)).toEqual(severance);
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/tv/95396?language=en-US",
    ]);
  });

  it("fetches a movie by id", async () => {
    const { client, requests } = fakeClient(200, { ...duneJson, runtime: 155 });

    expect(await client.getShow("movie", 438631)).toEqual(dune);
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/movie/438631?language=en-US",
    ]);
  });

  it("returns undefined for an unknown id", async () => {
    const { client } = fakeClient(404, { status_code: 34 });

    expect(await client.getShow("tv", 999_999_999)).toBeUndefined();
  });
});

describe("findByImdbId", () => {
  it("returns the TV result for an IMDb id", async () => {
    const { client, requests } = fakeClient(200, {
      movie_results: [],
      tv_results: [severanceJson],
      person_results: [],
    });

    expect(await client.findByImdbId("tt11280740")).toEqual(severance);
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/find/tt11280740?language=en-US&external_source=imdb_id",
    ]);
  });

  it("returns the movie result for an IMDb id", async () => {
    const { client } = fakeClient(200, { movie_results: [duneJson], tv_results: [] });

    expect(await client.findByImdbId("tt1160419")).toEqual(dune);
  });

  it("returns undefined when the IMDb id is neither a series nor a movie", async () => {
    const { client } = fakeClient(200, {
      movie_results: [],
      tv_results: [],
      person_results: [{ id: 1, name: "Adam Scott" }],
    });

    expect(await client.findByImdbId("nm0778413")).toBeUndefined();
  });
});

/** A provider as TMDB's watch/providers endpoint returns it. */
const provider = (id: number, name: string, priority: number) => ({
  logo_path: `/${id}.jpg`,
  provider_id: id,
  provider_name: name,
  display_priority: priority,
});

describe("getWatchProviders", () => {
  it("returns the region's subscription, free and ad-supported offers, without rent or buy", async () => {
    const { client, requests } = fakeClient(200, {
      id: 87108,
      results: {
        AU: {
          link: "https://www.themoviedb.org/tv/87108-chernobyl/watch?locale=AU",
          flatrate: [provider(1899, "HBO Max", 92), provider(385, "BINGE", 7)],
          ads: [provider(132, "SBS On Demand", 24)],
          free: [provider(135, "ABC iview", 23)],
          rent: [provider(2, "Apple TV Store", 17)],
          buy: [provider(2, "Apple TV Store", 17)],
        },
        US: { link: "https://www.themoviedb.org/tv/87108-chernobyl/watch?locale=US" },
      },
    });

    expect(await client.getWatchProviders("tv", 87108, "AU")).toEqual({
      link: "https://www.themoviedb.org/tv/87108-chernobyl/watch?locale=AU",
      offers: [
        { providerId: 1899, name: "HBO Max", type: "flatrate", priority: 92 },
        { providerId: 385, name: "BINGE", type: "flatrate", priority: 7 },
        { providerId: 135, name: "ABC iview", type: "free", priority: 23 },
        { providerId: 132, name: "SBS On Demand", type: "ads", priority: 24 },
      ],
    });
    expect(requests[0]?.url).toBe(
      "https://api.themoviedb.org/3/tv/87108/watch/providers?language=en-US",
    );
  });

  it("returns no offers when the show isn't available in the region", async () => {
    const { client } = fakeClient(200, {
      id: 87108,
      results: { US: { link: "https://www.themoviedb.org/tv/87108-chernobyl/watch?locale=US" } },
    });

    expect(await client.getWatchProviders("tv", 87108, "AU")).toEqual({ link: null, offers: [] });
  });

  it("skips malformed providers", async () => {
    const { client } = fakeClient(200, {
      id: 87108,
      results: { AU: { flatrate: [{ provider_id: "8" }, provider(8, "Netflix", 1)] } },
    });

    expect(await client.getWatchProviders("tv", 87108, "AU")).toEqual({
      link: null,
      offers: [{ providerId: 8, name: "Netflix", type: "flatrate", priority: 1 }],
    });
  });

  it("asks for a movie's providers", async () => {
    const { client, requests } = fakeClient(200, { id: 438631, results: {} });

    await client.getWatchProviders("movie", 438631, "AU");
    expect(requests[0]?.url).toBe(
      "https://api.themoviedb.org/3/movie/438631/watch/providers?language=en-US",
    );
  });

  it("returns undefined for an unknown show", async () => {
    const { client } = fakeClient(404, { success: false });

    expect(await client.getWatchProviders("tv", 1, "AU")).toBeUndefined();
  });
});

describe("getDetails", () => {
  it("reads genre names and status", async () => {
    const { client, requests } = fakeClient(200, {
      ...severanceJson,
      status: "Returning Series",
      genres: [
        { id: 18, name: "Drama" },
        { id: 9648, name: "Mystery" },
        { id: 10765, name: "Sci-Fi & Fantasy" },
        { id: 1 },
      ],
    });

    expect(await client.getDetails("tv", 95396)).toEqual({
      genres: ["Drama", "Mystery", "Sci-Fi & Fantasy"],
      status: "Returning Series",
    });
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/tv/95396?language=en-US",
    ]);
  });

  it("reads a movie's genres and status", async () => {
    const { client, requests } = fakeClient(200, {
      ...duneJson,
      status: "Released",
      genres: [{ id: 878, name: "Science Fiction" }],
    });

    expect(await client.getDetails("movie", 438631)).toEqual({
      genres: ["Science Fiction"],
      status: "Released",
    });
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/movie/438631?language=en-US",
    ]);
  });

  it("returns no genres and a null status when TMDB has none", async () => {
    const { client } = fakeClient(200, { id: 1, name: "Bare" });

    expect(await client.getDetails("tv", 1)).toEqual({ genres: [], status: null });
  });

  it("returns undefined for an unknown show", async () => {
    const { client } = fakeClient(404, { status_code: 34 });

    expect(await client.getDetails("tv", 999_999_999)).toBeUndefined();
  });
});
