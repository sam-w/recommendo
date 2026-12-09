import { isContentKind, type ContentKind } from "../../content";
import type { UnfurlMetadata, UnfurlResult } from "../unfurl/unfurl";
import type { TmdbClient, TmdbShow } from "./client";

/** The TMDB calls show lookup makes. */
export type TmdbShowLookup = Pick<TmdbClient, "search" | "getShow" | "findByImdbId">;
import { primarySourceFor, type PrimarySource } from "./sources";

/** How the TMDB lookup was made. */
export type ResolveSource =
  | "tmdb_link" // themoviedb.org/tv/<id> or themoviedb.org/movie/<id>
  | "imdb_link" // imdb.com/title/tt<id>, via TMDB's find-by-IMDb-id
  | "page_title" // any other link: its page title, cleaned up, searched
  | "url_slug" // any other link whose page could not be read: its last path segment, searched
  | "text"; // not a link: searched as typed

export type ResolveResult =
  | {
      ok: true;
      source: ResolveSource;
      query: string;
      /** The linked page's metadata, when a non-TMDB, non-IMDb link was fetched successfully. */
      page: UnfurlMetadata | null;
      /** Set when the link is on a primary source, whose page details win over TMDB's. */
      primarySource: PrimarySource | null;
      candidates: TmdbShow[];
    }
  | { ok: false; error: "empty" | "unreadable_link" | "tmdb_unavailable" };

export type ResolveDeps = {
  tmdb: TmdbShowLookup;
  unfurl: (url: string) => Promise<UnfurlResult>;
};

/** Turns a pasted link or a typed title into TMDB titles to choose from, best match first. */
export async function resolveShow(input: string, deps: ResolveDeps): Promise<ResolveResult> {
  const text = input.trim();
  if (!text) return { ok: false, error: "empty" };

  try {
    const url = httpUrl(text);
    if (!url) return await search(deps, "text", text);

    const tmdbTitle = tmdbTitleFrom(url);
    if (tmdbTitle) {
      const show = await deps.tmdb.getShow(tmdbTitle.kind, tmdbTitle.tmdbId);
      return found("tmdb_link", String(tmdbTitle.tmdbId), show ? [show] : []);
    }

    const imdbId = imdbIdFrom(url);
    if (imdbId) {
      const show = await deps.tmdb.findByImdbId(imdbId);
      return found("imdb_link", imdbId, show ? [show] : []);
    }

    const unfurled = await deps.unfurl(url.href);
    const page = unfurled.ok ? unfurled.metadata : null;
    const primarySource = primarySourceFor(url) ?? null;
    const title = titleFromPage(page?.title ?? null);
    if (title) return await search(deps, "page_title", title, page, primarySource);

    const slug = titleFromSlug(url);
    if (!slug) return { ok: false, error: "unreadable_link" };
    return await search(deps, "url_slug", slug, page, primarySource);
  } catch {
    return { ok: false, error: "tmdb_unavailable" };
  }
}

async function search(
  deps: ResolveDeps,
  source: ResolveSource,
  query: string,
  page: UnfurlMetadata | null = null,
  primarySource: PrimarySource | null = null,
): Promise<ResolveResult> {
  return found(source, query, await deps.tmdb.search(query), page, primarySource);
}

function found(
  source: ResolveSource,
  query: string,
  candidates: TmdbShow[],
  page: UnfurlMetadata | null = null,
  primarySource: PrimarySource | null = null,
): ResolveResult {
  return { ok: true, source, query, page, primarySource, candidates };
}

function httpUrl(text: string): URL | undefined {
  if (!URL.canParse(text)) return undefined;
  const url = new URL(text);
  return url.protocol === "http:" || url.protocol === "https:" ? url : undefined;
}

function isHost(url: URL, domain: string): boolean {
  return url.hostname === domain || url.hostname.endsWith(`.${domain}`);
}

function tmdbTitleFrom(url: URL): { kind: ContentKind; tmdbId: number } | undefined {
  if (!isHost(url, "themoviedb.org")) return undefined;
  const [, kind, id] = /^\/(tv|movie)\/(\d+)/.exec(url.pathname) ?? [];
  return isContentKind(kind) && id ? { kind, tmdbId: Number(id) } : undefined;
}

function imdbIdFrom(url: URL): string | undefined {
  if (!isHost(url, "imdb.com")) return undefined;
  return /^\/(?:[a-z]{2}\/)?title\/(tt\d+)/.exec(url.pathname)?.[1];
}

/**
 * Pulls the show name out of a page title such as "Watch Stranger Things | Netflix Official
 * Site", "Prime Video: The Boys - Season 1" or "Severance (TV series) - Wikipedia".
 */
export function titleFromPage(pageTitle: string | null): string | undefined {
  if (!pageTitle) return undefined;
  const name = pageTitle
    .split(/\s[|–—-]\s/)[0]
    ?.replace(/^watch\s+/i, "")
    .replace(/^prime video:\s*/i, "")
    .replace(/\s*\(.*$/, "")
    .replace(/\s+tv (show|series)$/i, "")
    .trim();
  return name || undefined;
}

/** "/us/tv-show/the-bear" → "the bear"; "/tv/95396-severance" → "severance". */
export function titleFromSlug(url: URL): string | undefined {
  const segment = url.pathname.split("/").findLast((part) => part !== "");
  const words = segment?.replace(/^\d+-/, "").replace(/[-_]+/g, " ").trim();
  return words && !/^\d+$/.test(words) ? decodeURIComponent(words) : undefined;
}
