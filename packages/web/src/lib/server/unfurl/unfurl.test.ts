import { describe, expect, it } from "vitest";
import type { Lookup } from "./addresses";
import { unfurl, type UnfurlDeps } from "./unfurl";

type Route = { status?: number; headers?: Record<string, string>; body?: string | Uint8Array[] };

const HTML = { "content-type": "text/html; charset=utf-8" };

const lookup: Lookup = async (hostname) =>
  ({
    "internal.example": [{ address: "10.0.0.5", family: 4 }],
    "metadata.example": [{ address: "169.254.169.254", family: 4 }],
  })[hostname] ?? [{ address: "93.184.215.14", family: 4 }];

/** Serves `routes` by URL and records each URL requested. */
function fakeDeps(routes: Record<string, Route>, overrides: Partial<UnfurlDeps> = {}) {
  const requested: string[] = [];
  let chunksRead = 0;
  const deps: UnfurlDeps = {
    lookup,
    fetch: async (url) => {
      requested.push(url);
      const route = routes[url];
      if (!route) throw new TypeError("fetch failed");
      const chunks =
        typeof route.body === "string"
          ? [new TextEncoder().encode(route.body)]
          : (route.body ?? []);
      const stream = new ReadableStream<Uint8Array>(
        {
          pull(controller) {
            const chunk = chunks[chunksRead];
            if (chunk) {
              chunksRead++;
              controller.enqueue(chunk);
            } else {
              controller.close();
            }
          },
        },
        { highWaterMark: 0 },
      );
      return new Response(stream, {
        status: route.status ?? 200,
        headers: route.headers ?? HTML,
      });
    },
    ...overrides,
  };
  return { deps, requested, chunksRead: () => chunksRead };
}

const severancePage = `<!doctype html>
<html><head>
  <title>Severance (TV Series 2022– ) - IMDb</title>
  <meta property="og:title" content="Severance (TV Series 2022– ) ⭐ 8.7 | Drama, Mystery, Sci-Fi">
  <meta property="og:description" content="Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.">
  <meta property="og:image" content="https://m.media-amazon.com/images/M/severance.jpg">
  <meta property="og:site_name" content="IMDb">
  <meta property="og:type" content="video.tv_show">
  <meta property="og:url" content="https://www.imdb.com/title/tt11280740/">
</head><body></body></html>`;

describe("unfurl", () => {
  it("reads Open Graph metadata", async () => {
    const { deps } = fakeDeps({
      "https://www.imdb.com/title/tt11280740/?ref_=share": { body: severancePage },
    });

    expect(await unfurl("https://www.imdb.com/title/tt11280740/?ref_=share", deps)).toEqual({
      ok: true,
      metadata: {
        url: "https://www.imdb.com/title/tt11280740/?ref_=share",
        canonicalUrl: "https://www.imdb.com/title/tt11280740/",
        title: "Severance (TV Series 2022– ) ⭐ 8.7 | Drama, Mystery, Sci-Fi",
        description:
          "Mark leads a team of office workers whose memories have been surgically divided between their work and personal lives.",
        imageUrl: "https://m.media-amazon.com/images/M/severance.jpg",
        siteName: "IMDb",
        type: "video.tv_show",
      },
    });
  });

  it("falls back to Twitter tags, <title>, meta description and rel=canonical", async () => {
    const { deps } = fakeDeps({
      "https://tv.example/shows/slow-horses": {
        body: `<html><head>
          <title>
            Slow Horses &amp; Friends
          </title>
          <meta name="description" content="Disgraced MI5 agents.">
          <meta name="twitter:image" content="/img/slow-horses.jpg">
          <link rel="canonical" href="/shows/slow-horses">
        </head></html>`,
      },
    });

    expect(await unfurl("https://tv.example/shows/slow-horses", deps)).toEqual({
      ok: true,
      metadata: {
        url: "https://tv.example/shows/slow-horses",
        canonicalUrl: "https://tv.example/shows/slow-horses",
        title: "Slow Horses & Friends",
        description: "Disgraced MI5 agents.",
        imageUrl: "https://tv.example/img/slow-horses.jpg",
        siteName: null,
        type: null,
      },
    });
  });

  it("uses only the document <title>, not those inside inline SVG icons", async () => {
    const { deps } = fakeDeps({
      "https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F": {
        body: `<html><head><title>Prime Video: The Boys - Season 1</title></head>
          <body><svg><title>Caret Down</title></svg><svg><title>Channels</title></svg></body></html>`,
      },
    });

    const result = await unfurl(
      "https://www.primevideo.com/detail/0S1FYJ3LY9KTL9C7WFFAGA9F6F",
      deps,
    );

    expect(result.ok && result.metadata.title).toBe("Prime Video: The Boys - Season 1");
  });

  it("returns nulls for a page without metadata and drops non-http(s) images", async () => {
    const { deps } = fakeDeps({
      "https://tv.example/bare": {
        body: `<html><head><meta property="og:image" content="data:image/png;base64,AAAA"></head></html>`,
      },
    });

    expect(await unfurl("https://tv.example/bare", deps)).toEqual({
      ok: true,
      metadata: {
        url: "https://tv.example/bare",
        canonicalUrl: null,
        title: null,
        description: null,
        imageUrl: null,
        siteName: null,
        type: null,
      },
    });
  });

  it("follows redirects and reports the final URL", async () => {
    const { deps, requested } = fakeDeps({
      "http://imdb.example/severance": {
        status: 301,
        headers: { location: "https://www.imdb.com/title/tt11280740/?ref_=share" },
      },
      "https://www.imdb.com/title/tt11280740/?ref_=share": {
        status: 302,
        headers: { location: "/title/tt11280740/" },
      },
      "https://www.imdb.com/title/tt11280740/": { body: severancePage },
    });

    const result = await unfurl("http://imdb.example/severance", deps);

    expect(result.ok && result.metadata.url).toBe("https://www.imdb.com/title/tt11280740/");
    expect(requested).toEqual([
      "http://imdb.example/severance",
      "https://www.imdb.com/title/tt11280740/?ref_=share",
      "https://www.imdb.com/title/tt11280740/",
    ]);
  });

  it("stops after 3 redirects", async () => {
    const { deps, requested } = fakeDeps({
      "https://tv.example/1": { status: 302, headers: { location: "/2" } },
      "https://tv.example/2": { status: 302, headers: { location: "/3" } },
      "https://tv.example/3": { status: 302, headers: { location: "/4" } },
      "https://tv.example/4": { status: 302, headers: { location: "/5" } },
    });

    expect(await unfurl("https://tv.example/1", deps)).toEqual({
      ok: false,
      error: "too_many_redirects",
    });
    expect(requested).toHaveLength(4);
  });

  it.each([
    ["internal.example", "https://internal.example/"],
    ["metadata.example", "https://metadata.example/latest/meta-data/"],
    ["loopback IPv4", "http://127.0.0.1/"],
    ["loopback IPv6", "http://[::1]/"],
    ["IPv4-mapped loopback", "http://[::ffff:127.0.0.1]/"],
    ["cloud metadata IP", "http://169.254.169.254/latest/meta-data/"],
  ])("refuses %s without fetching it", async (_label, url) => {
    const { deps, requested } = fakeDeps({});

    expect(await unfurl(url, deps)).toEqual({ ok: false, error: "blocked_address" });
    expect(requested).toEqual([]);
  });

  it("refuses a redirect to a private host", async () => {
    const { deps, requested } = fakeDeps({
      "https://tv.example/go": { status: 302, headers: { location: "http://internal.example/" } },
    });

    expect(await unfurl("https://tv.example/go", deps)).toEqual({
      ok: false,
      error: "blocked_address",
    });
    expect(requested).toEqual(["https://tv.example/go"]);
  });

  it("reports a private address found when connecting", async () => {
    const { deps } = fakeDeps(
      {},
      {
        fetch: async () => {
          throw new TypeError("fetch failed", {
            cause: new (await import("./addresses")).BlockedAddressError("rebound.example"),
          });
        },
      },
    );

    expect(await unfurl("https://rebound.example/", deps)).toEqual({
      ok: false,
      error: "blocked_address",
    });
  });

  it.each([
    ["not a URL", "severance"],
    ["javascript: scheme", "javascript:alert(1)"],
    ["ftp: scheme", "ftp://tv.example/file"],
    ["credentials", "https://user:pass@tv.example/"],
    ["non-default port", "https://tv.example:8443/"],
  ])("rejects %s as invalid_url", async (_label, url) => {
    const { deps, requested } = fakeDeps({});

    expect(await unfurl(url, deps)).toEqual({ ok: false, error: "invalid_url" });
    expect(requested).toEqual([]);
  });

  it("rejects a redirect to a non-http(s) URL", async () => {
    const { deps } = fakeDeps({
      "https://tv.example/go": { status: 302, headers: { location: "file:///etc/passwd" } },
    });

    expect(await unfurl("https://tv.example/go", deps)).toEqual({
      ok: false,
      error: "invalid_url",
    });
  });

  it("reports HTTP errors with their status", async () => {
    const { deps } = fakeDeps({ "https://tv.example/gone": { status: 404, body: "Not found" } });

    expect(await unfurl("https://tv.example/gone", deps)).toEqual({
      ok: false,
      error: "http_error",
      status: 404,
    });
  });

  it("reports a bot challenge (202) as an HTTP error rather than empty metadata", async () => {
    const { deps } = fakeDeps({
      "https://www.imdb.com/title/tt11280740/": {
        status: 202,
        body: "<html><head><title></title><script>window.awsWafCookieDomainList = []</script></head></html>",
      },
    });

    expect(await unfurl("https://www.imdb.com/title/tt11280740/", deps)).toEqual({
      ok: false,
      error: "http_error",
      status: 202,
    });
  });

  it("rejects responses that are not HTML", async () => {
    const { deps } = fakeDeps({
      "https://tv.example/poster.jpg": { headers: { "content-type": "image/jpeg" }, body: "…" },
    });

    expect(await unfurl("https://tv.example/poster.jpg", deps)).toEqual({
      ok: false,
      error: "not_html",
    });
  });

  it("reads only up to maxBytes of a large page", async () => {
    const encoder = new TextEncoder();
    const { deps, chunksRead } = fakeDeps(
      {
        "https://tv.example/huge": {
          body: [
            encoder.encode(`<html><head><meta property="og:title" content="The Bear"></head>`),
            encoder.encode("x".repeat(100)),
            encoder.encode("never read"),
            encoder.encode("never read"),
          ],
        },
      },
      { maxBytes: 100 },
    );

    const result = await unfurl("https://tv.example/huge", deps);

    expect(result.ok && result.metadata.title).toBe("The Bear");
    expect(chunksRead()).toBe(2);
  });

  it("times out a slow response", async () => {
    const { deps } = fakeDeps(
      {},
      {
        timeoutMs: 20,
        fetch: (_url, init) =>
          new Promise((_resolve, reject) => {
            init.signal.addEventListener("abort", () => reject(init.signal.reason));
          }),
      },
    );

    expect(await unfurl("https://tv.example/slow", deps)).toEqual({ ok: false, error: "timeout" });
  });

  it("reports other network failures as fetch_failed", async () => {
    const { deps } = fakeDeps({});

    expect(await unfurl("https://tv.example/unreachable", deps)).toEqual({
      ok: false,
      error: "fetch_failed",
    });
  });

  it("decodes the charset from the Content-Type header", async () => {
    const { deps } = fakeDeps({
      "https://tv.example/latin1": {
        headers: { "content-type": "text/html; charset=windows-1252" },
        // "Shōgun" isn't in windows-1252, so use "Café Society": é is byte 0xE9.
        body: [
          new Uint8Array([
            ...new TextEncoder().encode('<meta property="og:title" content="Caf'),
            0xe9,
            ...new TextEncoder().encode(' Society">'),
          ]),
        ],
      },
    });

    const result = await unfurl("https://tv.example/latin1", deps);

    expect(result.ok && result.metadata.title).toBe("Café Society");
  });
});
