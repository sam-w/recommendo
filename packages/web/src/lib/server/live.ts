// The app's clients for TMDB, Movie of the Night and linked pages, built from the environment.
import { MOTN_API_KEY, TMDB_API_TOKEN } from "$app/env/private";
import { contentRefs, type ContentKind } from "../content";
import { cacheDb } from "./cache/index";
import { getShowDetails, type ShowDetails } from "./shows/details";
import { createTmdbClient } from "./tmdb/client";
import type { ResolveDeps } from "./tmdb/resolve";
import { defaultUnfurlDeps } from "./unfurl/fetcher";
import { unfurl } from "./unfurl/unfurl";
import { getAvailability, type Availability } from "./watch/availability";
import { createMotnClient } from "./watch/motn";

const tmdb = TMDB_API_TOKEN ? createTmdbClient({ token: TMDB_API_TOKEN }) : undefined;
const motn = MOTN_API_KEY ? createMotnClient({ apiKey: MOTN_API_KEY }) : undefined;

type Show = { kind: ContentKind; tmdbId: number | null };

/** Live TMDB and unfurl clients for show lookup, or undefined when TMDB_API_TOKEN is not set. */
export const showLookupDeps: ResolveDeps | undefined = tmdb && {
  tmdb,
  unfurl: (url) => unfurl(url, defaultUnfurlDeps),
};

/** Where each show streams in Australia, by `contentKey`. Empty when TMDB_API_TOKEN is not set. */
export async function whereToWatch(shows: Show[]): Promise<Record<string, Availability | null>> {
  if (!tmdb) return {};
  const deps = { cache: await cacheDb(), now: () => new Date(), tmdb, motn };
  return getAvailability(deps, contentRefs(shows));
}

/** Each show's genres and status, by `contentKey`. Empty when TMDB_API_TOKEN is not set. */
export async function showDetails(shows: Show[]): Promise<Record<string, ShowDetails | null>> {
  if (!tmdb) return {};
  return getShowDetails(
    { cache: await cacheDb(), now: () => new Date(), tmdb },
    contentRefs(shows),
  );
}

/**
 * Where a list's shows stream and their details, not awaited, so the page renders while they are
 * fetched.
 */
export function listData(shows: Show[]) {
  return { availability: whereToWatch(shows), details: showDetails(shows) };
}
