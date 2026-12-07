import { describe, expect, it } from "vitest";
import { createMotnClient, MotnError } from "./motn";

/** Answers every request with `status` and `body`, recording the URLs and headers sent. */
function fakeClient(status: number, body: unknown) {
  const requests: { url: string; headers: Record<string, string> }[] = [];
  const client = createMotnClient({
    apiKey: "test-key",
    fetch: async (url, init) => {
      requests.push({ url, headers: init.headers });
      return { status, ok: status >= 200 && status < 300, json: async () => body };
    },
  });
  return { client, requests };
}

const service = (id: string) => ({ id, name: id, homePage: `https://${id}.example/` });

describe("getTvLinks", () => {
  it("asks for the show by TMDB id in one country, with the API key", async () => {
    const { client, requests } = fakeClient(200, { streamingOptions: { au: [] } });

    await client.getTvLinks(87108, "au");

    expect(requests).toEqual([
      {
        url: "https://api.movieofthenight.com/v4/shows/tv/87108?country=au&series_granularity=show",
        headers: { accept: "application/json", "x-api-key": "test-key" },
      },
    ]);
  });

  it("keeps free, subscription and add-on links and drops rent and buy", async () => {
    const { client } = fakeClient(200, {
      streamingOptions: {
        au: [
          {
            service: service("hbo"),
            type: "subscription",
            link: "https://hbomax.example/chernobyl",
          },
          { service: service("sbsondemand"), type: "free", link: "https://sbs.example/chernobyl" },
          {
            service: service("prime"),
            addon: service("bingeau"),
            type: "addon",
            link: "https://prime.example/chernobyl",
          },
          { service: service("apple"), type: "buy", link: "https://apple.example/buy" },
          { service: service("apple"), type: "rent", link: "https://apple.example/rent" },
          { service: service("netflix"), type: "subscription" },
        ],
      },
    });

    expect(await client.getTvLinks(87108, "au")).toEqual([
      {
        serviceId: "hbo",
        addonId: null,
        type: "subscription",
        link: "https://hbomax.example/chernobyl",
      },
      {
        serviceId: "sbsondemand",
        addonId: null,
        type: "free",
        link: "https://sbs.example/chernobyl",
      },
      {
        serviceId: "prime",
        addonId: "bingeau",
        type: "addon",
        link: "https://prime.example/chernobyl",
      },
    ]);
  });

  it("returns no links when the show isn't streaming in the country", async () => {
    const { client } = fakeClient(200, { streamingOptions: { us: [] } });

    expect(await client.getTvLinks(87108, "au")).toEqual([]);
  });

  it("returns no links for a show MotN doesn't know", async () => {
    const { client } = fakeClient(404, { message: "Not Found" });

    expect(await client.getTvLinks(1, "au")).toEqual([]);
  });

  it("throws MotnError on other failures", async () => {
    const { client } = fakeClient(429, { message: "Too Many Requests" });

    await expect(client.getTvLinks(87108, "au")).rejects.toEqual(new MotnError(429));
  });
});
