import { MOTN_API_KEY, TMDB_API_TOKEN } from "$app/env/private";
import { cacheDb } from "../cache/index";
import { createTmdbClient } from "../tmdb/client";
import { getAvailability, type Availability } from "./availability";
import { createMotnClient } from "./motn";

const tmdb = TMDB_API_TOKEN ? createTmdbClient({ token: TMDB_API_TOKEN }) : undefined;
const motn = MOTN_API_KEY ? createMotnClient({ apiKey: MOTN_API_KEY }) : undefined;

/** Where each show streams in Australia, by TMDB id. Empty when TMDB_API_TOKEN is not set. */
export async function whereToWatch(
  tmdbIds: (number | null)[],
): Promise<Record<number, Availability | null>> {
  if (!tmdb) return {};
  const ids = tmdbIds.filter((id) => id !== null);
  return getAvailability({ cache: await cacheDb(), now: () => new Date(), tmdb, motn }, ids);
}
