// The app's clients for TMDB, Movie of the Night and linked pages, built from the environment.
import { MOTN_API_KEY, TMDB_API_TOKEN } from "$app/env/private";
import { contentRefs, type ContentKind } from "../content";
import { cacheDb } from "./cache/index";
import { getContentDetails, type ContentDetails } from "./content/details";
import { createTmdbClient } from "./tmdb/client";
import type { ResolveDeps } from "./tmdb/resolve";
import { defaultUnfurlDeps } from "./unfurl/fetcher";
import { unfurl } from "./unfurl/unfurl";
import { getAvailability, type Availability } from "./watch/availability";
import { createMotnClient } from "./watch/motn";

const tmdb = TMDB_API_TOKEN ? createTmdbClient({ token: TMDB_API_TOKEN }) : undefined;
const motn = MOTN_API_KEY ? createMotnClient({ apiKey: MOTN_API_KEY }) : undefined;

type ListItem = { kind: ContentKind; tmdbId: number | null };

/** Live TMDB and unfurl clients for content lookup, or undefined when TMDB_API_TOKEN is not set. */
export const contentLookupDeps: ResolveDeps | undefined = tmdb && {
  tmdb,
  unfurl: (url) => unfurl(url, defaultUnfurlDeps),
};

/** Where each title streams in Australia, by `contentKey`. Empty when TMDB_API_TOKEN is not set. */
export async function whereToWatch(
  items: ListItem[],
): Promise<Record<string, Availability | null>> {
  if (!tmdb) return {};
  const deps = { cache: await cacheDb(), now: () => new Date(), tmdb, motn };
  return getAvailability(deps, contentRefs(items));
}

/** Each title's genres and status, by `contentKey`. Empty when TMDB_API_TOKEN is not set. */
export async function contentDetails(
  items: ListItem[],
): Promise<Record<string, ContentDetails | null>> {
  if (!tmdb) return {};
  return getContentDetails(
    { cache: await cacheDb(), now: () => new Date(), tmdb },
    contentRefs(items),
  );
}

/**
 * Where a list's titles stream and their details, not awaited, so the page renders while they are
 * fetched.
 */
export function listData(items: ListItem[]) {
  return { availability: whereToWatch(items), details: contentDetails(items) };
}
