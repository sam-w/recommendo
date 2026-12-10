import type { ContentKind } from "../../content";
import type { TmdbContent } from "./client";
import { mergeContent, type MergedContent } from "./merge";
import {
  resolveContent,
  type ResolveDeps,
  type ResolveResult,
  type TmdbContentLookup,
} from "./resolve";

export type ContentChoice = { tmdb: TmdbContent | null; details: MergedContent };

export type ContentLookup =
  | { ok: true; url: string | null; choices: ContentChoice[] }
  | Extract<ResolveResult, { ok: false }>;

/**
 * What the add form offers for a pasted link or typed title: each TMDB candidate merged with the
 * linked page, best match first, and the link itself. A page TMDB can't match is offered on its own.
 */
export async function lookUpContent(input: string, deps: ResolveDeps): Promise<ContentLookup> {
  const result = await resolveContent(input, deps);
  if (!result.ok) return result;

  const { page, primarySource } = result;
  const candidates = result.candidates.length > 0 ? result.candidates : [null];
  const choices = candidates.flatMap((tmdb) => {
    const details = mergeContent(tmdb ?? undefined, page, primarySource);
    return details ? [{ tmdb, details }] : [];
  });
  return { ok: true, url: result.source === "text" ? null : input.trim(), choices };
}

export type TmdbDescriptionLookup =
  | { ok: true; text: string | null }
  | { ok: false; error: "tmdb_unavailable" };

/** TMDB's current description of a saved item; null when TMDB has none or doesn't know the id. */
export async function lookUpTmdbDescription(
  kind: ContentKind,
  tmdbId: number,
  tmdb: Pick<TmdbContentLookup, "getContent">,
): Promise<TmdbDescriptionLookup> {
  try {
    return { ok: true, text: (await tmdb.getContent(kind, tmdbId))?.overview ?? null };
  } catch {
    return { ok: false, error: "tmdb_unavailable" };
  }
}
