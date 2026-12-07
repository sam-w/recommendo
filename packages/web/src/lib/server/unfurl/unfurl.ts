import { Parser } from "htmlparser2";
import { BlockedAddressError, isPublicHost, type Lookup } from "./addresses";

export type UnfurlMetadata = {
  /** The page actually fetched, after redirects. */
  url: string;
  /** `og:url` or `<link rel="canonical">`, which often drops tracking parameters. */
  canonicalUrl: string | null;
  title: string | null;
  description: string | null;
  imageUrl: string | null;
  siteName: string | null;
  /** `og:type`, e.g. `video.tv_show`. */
  type: string | null;
};

export type UnfurlError =
  | "invalid_url"
  | "blocked_address"
  | "too_many_redirects"
  | "http_error"
  | "not_html"
  | "timeout"
  | "fetch_failed";

export type UnfurlResult =
  | { ok: true; metadata: UnfurlMetadata }
  | { ok: false; error: UnfurlError; status?: number };

/** The subset of a fetch Response that unfurl uses, so global fetch and undici both fit. */
export type FetchResponse = {
  status: number;
  headers: { get(name: string): string | null };
  body: {
    getReader(): {
      read(): Promise<{ done: boolean; value?: Uint8Array }>;
      cancel(): Promise<void>;
    };
    cancel(): Promise<void>;
  } | null;
};

export type UnfurlDeps = {
  fetch: (
    url: string,
    init: { redirect: "manual"; signal: AbortSignal; headers: Record<string, string> },
  ) => Promise<FetchResponse>;
  lookup: Lookup;
  timeoutMs?: number;
  maxBytes?: number;
};

const DEFAULT_TIMEOUT_MS = 5000;
// Open Graph tags are in <head>; bytes past this are not read.
const DEFAULT_MAX_BYTES = 1024 * 1024;
const MAX_REDIRECTS = 3;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
// Other 2xx statuses carry no page; bot challenges (e.g. AWS WAF) answer 202.
const CONTENT_STATUSES = new Set([200, 203]);
const HTML_CONTENT_TYPE = /^\s*(text\/html|application\/xhtml\+xml)\s*(;|$)/i;

const REQUEST_HEADERS = {
  accept: "text/html,application/xhtml+xml",
  "accept-language": "en",
  "user-agent": "Mozilla/5.0 (compatible; recommendo/0.1; link preview)",
};

/**
 * Fetches a page and reads its Open Graph metadata. Only public http(s) hosts on default ports
 * are fetched, and every redirect is re-checked.
 */
export async function unfurl(rawUrl: string, deps: UnfurlDeps): Promise<UnfurlResult> {
  const signal = AbortSignal.timeout(deps.timeoutMs ?? DEFAULT_TIMEOUT_MS);
  try {
    return await fetchAndParse(rawUrl, deps, signal);
  } catch (error) {
    if (signal.aborted) return { ok: false, error: "timeout" };
    if (causedByBlockedAddress(error)) return { ok: false, error: "blocked_address" };
    return { ok: false, error: "fetch_failed" };
  }
}

async function fetchAndParse(
  rawUrl: string,
  deps: UnfurlDeps,
  signal: AbortSignal,
): Promise<UnfurlResult> {
  let url = fetchableUrl(rawUrl);
  for (let redirects = 0; ; redirects++) {
    if (!url) return { ok: false, error: "invalid_url" };
    if (!(await isPublicHost(url.hostname, deps.lookup))) {
      return { ok: false, error: "blocked_address" };
    }

    const response = await deps.fetch(url.href, {
      redirect: "manual",
      signal,
      headers: REQUEST_HEADERS,
    });

    if (REDIRECT_STATUSES.has(response.status)) {
      await response.body?.cancel();
      if (redirects === MAX_REDIRECTS) return { ok: false, error: "too_many_redirects" };
      const location = response.headers.get("location");
      url = location ? fetchableUrl(location, url) : undefined;
      continue;
    }

    if (!CONTENT_STATUSES.has(response.status)) {
      await response.body?.cancel();
      return { ok: false, error: "http_error", status: response.status };
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (!HTML_CONTENT_TYPE.test(contentType)) {
      await response.body?.cancel();
      return { ok: false, error: "not_html" };
    }

    const html = await readText(response, deps.maxBytes ?? DEFAULT_MAX_BYTES, contentType);
    return { ok: true, metadata: parseMetadata(html, url) };
  }
}

/** An http(s) URL with no credentials and the default port, or undefined. */
function fetchableUrl(raw: string, base?: URL): URL | undefined {
  if (!URL.canParse(raw.trim(), base)) return undefined;
  const url = new URL(raw.trim(), base);
  const allowed =
    (url.protocol === "http:" || url.protocol === "https:") &&
    url.username === "" &&
    url.password === "" &&
    url.port === "";
  return allowed ? url : undefined;
}

async function readText(
  response: FetchResponse,
  maxBytes: number,
  contentType: string,
): Promise<string> {
  const chunks: Uint8Array[] = [];
  let total = 0;
  const reader = response.body?.getReader();
  if (reader) {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      chunks.push(value);
      total += value.byteLength;
    }
    await reader.cancel();
  }

  const bytes = new Uint8Array(Math.min(total, maxBytes));
  let offset = 0;
  for (const chunk of chunks) {
    const part = chunk.subarray(0, bytes.byteLength - offset);
    bytes.set(part, offset);
    offset += part.byteLength;
  }
  return decoderFor(contentType).decode(bytes);
}

function decoderFor(contentType: string): TextDecoder {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  try {
    return new TextDecoder(charset ?? "utf-8");
  } catch {
    return new TextDecoder("utf-8");
  }
}

export function parseMetadata(html: string, pageUrl: URL): UnfurlMetadata {
  const meta = new Map<string, string>();
  let titleText = "";
  let inTitle = false;
  let titleDone = false;
  let canonicalLink: string | undefined;

  const parser = new Parser(
    {
      onopentag(name, attributes) {
        // Only the first <title>: inline SVG icons have their own.
        if (name === "title" && !titleDone) inTitle = true;
        if (name === "meta") {
          const key = (attributes.property ?? attributes.name)?.toLowerCase();
          if (key && attributes.content !== undefined && !meta.has(key)) {
            meta.set(key, attributes.content);
          }
        }
        if (name === "link" && attributes.rel?.toLowerCase() === "canonical") {
          canonicalLink ??= attributes.href;
        }
      },
      ontext(text) {
        if (inTitle) titleText += text;
      },
      onclosetag(name) {
        if (name === "title" && inTitle) {
          inTitle = false;
          titleDone = true;
        }
      },
    },
    { decodeEntities: true },
  );
  parser.write(html);
  parser.end();

  const first = (...keys: string[]) =>
    keys.map((key) => clean(meta.get(key))).find((value) => value !== null) ?? null;

  return {
    url: pageUrl.href,
    canonicalUrl: httpUrl(first("og:url") ?? clean(canonicalLink), pageUrl),
    title: first("og:title", "twitter:title") ?? clean(titleText),
    description: first("og:description", "twitter:description", "description"),
    imageUrl: httpUrl(
      first(
        "og:image:secure_url",
        "og:image",
        "og:image:url",
        "twitter:image",
        "twitter:image:src",
      ),
      pageUrl,
    ),
    siteName: first("og:site_name"),
    type: first("og:type"),
  };
}

function clean(text: string | undefined): string | null {
  return text?.replace(/\s+/g, " ").trim() || null;
}

/** Resolves a possibly relative URL against the page; null unless http(s). */
function httpUrl(value: string | null, base: URL): string | null {
  if (!value || !URL.canParse(value, base)) return null;
  const url = new URL(value, base);
  return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
}

function causedByBlockedAddress(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (e instanceof BlockedAddressError) return true;
  }
  return false;
}
