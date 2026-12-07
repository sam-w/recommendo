import { TMDB_API_TOKEN } from "$app/env/private";
import { cacheDb } from "../cache/index";
import { createTmdbClient } from "../tmdb/client";
import { getShowDetails, type ShowDetails } from "./details";

const tmdb = TMDB_API_TOKEN ? createTmdbClient({ token: TMDB_API_TOKEN }) : undefined;

/** Each show's genres and status, by TMDB id. Empty when TMDB_API_TOKEN is not set. */
export async function showDetails(
  tmdbIds: (number | null)[],
): Promise<Record<number, ShowDetails | null>> {
  if (!tmdb) return {};
  const ids = tmdbIds.filter((id) => id !== null);
  return getShowDetails({ cache: await cacheDb(), now: () => new Date(), tmdb }, ids);
}
