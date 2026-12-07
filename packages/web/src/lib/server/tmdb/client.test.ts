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
  tmdbId: 95396,
  name: "Severance",
  originalName: "Severance",
  overview: "Mark leads a team of office workers whose memories have been surgically divided.",
  posterUrl: "https://image.tmdb.org/t/p/w342/pPHpeI2X1qEd1CS1SeyrdhZ4qnT.jpg",
  firstAirDate: "2022-02-17",
  tmdbUrl: "https://www.themoviedb.org/tv/95396",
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

describe("searchTv", () => {
  it("sends the query with the bearer token and maps results", async () => {
    const { client, requests } = fakeClient(200, {
      page: 1,
      results: [
        severanceJson,
        {
          id: 1,
          name: "Severance Pay",
          original_name: "Severance Pay",
          overview: "",
          poster_path: null,
          first_air_date: "",
        },
      ],
    });

    expect(await client.searchTv("severance")).toEqual([
      severance,
      {
        tmdbId: 1,
        name: "Severance Pay",
        originalName: "Severance Pay",
        overview: null,
        posterUrl: null,
        firstAirDate: null,
        tmdbUrl: "https://www.themoviedb.org/tv/1",
      },
    ]);
    expect(requests).toEqual([
      {
        url: "https://api.themoviedb.org/3/search/tv?language=en-US&query=severance&include_adult=false&page=1",
        headers: { accept: "application/json", authorization: "Bearer test-token" },
      },
    ]);
  });

  it("returns at most 5 results and skips malformed ones", async () => {
    const results = [
      { id: "not-a-number", name: "Bad" },
      ...Array.from({ length: 7 }, (_, i) => ({ id: i, name: `Show ${i}` })),
    ];
    const { client } = fakeClient(200, { results });

    expect((await client.searchTv("show")).map((show) => show.tmdbId)).toEqual([0, 1, 2, 3, 4]);
  });

  it("throws TmdbError on a failed request", async () => {
    const { client } = fakeClient(401, { status_code: 7, status_message: "Invalid API key" });

    await expect(client.searchTv("severance")).rejects.toThrow(new TmdbError(401));
  });
});

describe("getTv", () => {
  it("fetches a show by id", async () => {
    const { client, requests } = fakeClient(200, { ...severanceJson, number_of_seasons: 2 });

    expect(await client.getTv(95396)).toEqual(severance);
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/tv/95396?language=en-US",
    ]);
  });

  it("returns undefined for an unknown id", async () => {
    const { client } = fakeClient(404, { status_code: 34 });

    expect(await client.getTv(999_999_999)).toBeUndefined();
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

  it("returns undefined when the IMDb id is not a TV show", async () => {
    const { client } = fakeClient(200, {
      movie_results: [{ id: 1, title: "A film" }],
      tv_results: [],
    });

    expect(await client.findByImdbId("tt0111161")).toBeUndefined();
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

    expect(await client.getWatchProviders(87108, "AU")).toEqual({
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

    expect(await client.getWatchProviders(87108, "AU")).toEqual({ link: null, offers: [] });
  });

  it("skips malformed providers", async () => {
    const { client } = fakeClient(200, {
      id: 87108,
      results: { AU: { flatrate: [{ provider_id: "8" }, provider(8, "Netflix", 1)] } },
    });

    expect(await client.getWatchProviders(87108, "AU")).toEqual({
      link: null,
      offers: [{ providerId: 8, name: "Netflix", type: "flatrate", priority: 1 }],
    });
  });

  it("returns undefined for an unknown show", async () => {
    const { client } = fakeClient(404, { success: false });

    expect(await client.getWatchProviders(1, "AU")).toBeUndefined();
  });
});

describe("getTvDetails", () => {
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

    expect(await client.getTvDetails(95396)).toEqual({
      genres: ["Drama", "Mystery", "Sci-Fi & Fantasy"],
      status: "Returning Series",
    });
    expect(requests.map((request) => request.url)).toEqual([
      "https://api.themoviedb.org/3/tv/95396?language=en-US",
    ]);
  });

  it("returns no genres and a null status when TMDB has none", async () => {
    const { client } = fakeClient(200, { id: 1, name: "Bare" });

    expect(await client.getTvDetails(1)).toEqual({ genres: [], status: null });
  });

  it("returns undefined for an unknown show", async () => {
    const { client } = fakeClient(404, { status_code: 34 });

    expect(await client.getTvDetails(999_999_999)).toBeUndefined();
  });
});
