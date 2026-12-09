import type { ContentKind } from "../../content";
import type { TmdbShow } from "./client";
import { mergeShow, type MergedShow } from "./merge";
import { resolveShow, type ResolveDeps, type ResolveResult } from "./resolve";
import { primarySourceFor } from "./sources";

export type ShowChoice = { tmdb: TmdbShow | null; details: MergedShow };

export type ShowLookup =
  | { ok: true; url: string | null; choices: ShowChoice[] }
  | Extract<ResolveResult, { ok: false }>;

/**
 * What the add form offers for a pasted link or typed title: each TMDB candidate merged with the
 * linked page, best match first, and the link itself. A page TMDB can't match is offered on its own.
 */
export async function lookUpShow(input: string, deps: ResolveDeps): Promise<ShowLookup> {
  const result = await resolveShow(input, deps);
  if (!result.ok) return result;

  const { page, primarySource } = result;
  const candidates = result.candidates.length > 0 ? result.candidates : [null];
  const choices = candidates.flatMap((tmdb) => {
    const details = mergeShow(tmdb ?? undefined, page, primarySource);
    return details ? [{ tmdb, details }] : [];
  });
  return { ok: true, url: result.source === "text" ? null : input.trim(), choices };
}

export type DescriptionLookup =
  | { ok: true; choices: MergedShow["overviewChoices"] }
  | { ok: false; error: "tmdb_unavailable" };

/**
 * Fetches a saved show's descriptions again, from its link's page and its TMDB entry, default
 * first. A page that can't be read is skipped.
 */
export async function lookUpDescriptions(
  show: { url: string | null; kind: ContentKind; tmdbId: number | null },
  deps: ResolveDeps,
): Promise<DescriptionLookup> {
  try {
    const [tmdb, page] = await Promise.all([
      show.tmdbId === null ? undefined : deps.tmdb.getShow(show.kind, show.tmdbId),
      show.url === null ? null : deps.unfurl(show.url).then((r) => (r.ok ? r.metadata : null)),
    ]);
    const primarySource = show.url ? (primarySourceFor(new URL(show.url)) ?? null) : null;
    return { ok: true, choices: mergeShow(tmdb, page, primarySource)?.overviewChoices ?? [] };
  } catch {
    return { ok: false, error: "tmdb_unavailable" };
  }
}
