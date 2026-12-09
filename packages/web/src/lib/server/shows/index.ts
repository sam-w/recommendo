import { TMDB_API_TOKEN } from "$app/env/private";
import type { ContentKind } from "../../content";
import { cacheDb } from "../cache/index";
import { createTmdbClient } from "../tmdb/client";
import { getShowDetails, type ShowDetails } from "./details";

const tmdb = TMDB_API_TOKEN ? createTmdbClient({ token: TMDB_API_TOKEN }) : undefined;

/** Each show's genres and status, by `contentKey`. Empty when TMDB_API_TOKEN is not set. */
export async function showDetails(
  shows: { kind: ContentKind; tmdbId: number | null }[],
): Promise<Record<string, ShowDetails | null>> {
  if (!tmdb) return {};
  const refs = shows.flatMap(({ kind, tmdbId }) => (tmdbId === null ? [] : [{ kind, tmdbId }]));
  return getShowDetails({ cache: await cacheDb(), now: () => new Date(), tmdb }, refs);
}
