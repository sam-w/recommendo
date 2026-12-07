import type { TmdbShow } from "./client";
import { mergeShow, type ShowDetails } from "./merge";
import { resolveShow, type ResolveDeps, type ResolveResult } from "./resolve";

export type ShowChoice = { tmdb: TmdbShow | null; details: ShowDetails };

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
