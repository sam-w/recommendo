import type { ContentKind } from "../../content";
import type { TmdbContent } from "./client";
import { mergeContent, type MergedContent } from "./merge";
import { resolveContent, type ResolveDeps, type ResolveResult } from "./resolve";
import { primarySourceFor } from "./sources";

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

export type DescriptionLookup =
  | { ok: true; choices: MergedContent["overviewChoices"] }
  | { ok: false; error: "tmdb_unavailable" };

/**
 * Fetches a saved item's descriptions again, from its link's page and its TMDB entry, default
 * first. A page that can't be read is skipped.
 */
export async function lookUpDescriptions(
  item: { url: string | null; kind: ContentKind; tmdbId: number | null },
  deps: ResolveDeps,
): Promise<DescriptionLookup> {
  try {
    const [tmdb, page] = await Promise.all([
      item.tmdbId === null ? undefined : deps.tmdb.getContent(item.kind, item.tmdbId),
      item.url === null ? null : deps.unfurl(item.url).then((r) => (r.ok ? r.metadata : null)),
    ]);
    const primarySource = item.url ? (primarySourceFor(new URL(item.url)) ?? null) : null;
    return { ok: true, choices: mergeContent(tmdb, page, primarySource)?.overviewChoices ?? [] };
  } catch {
    return { ok: false, error: "tmdb_unavailable" };
  }
}
