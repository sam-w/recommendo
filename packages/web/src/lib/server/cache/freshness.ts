import { contentKey, type ContentRef } from "../../content";

export const DAY_MS = 24 * 60 * 60 * 1000;

/** How long cached TMDB data is kept: inside TMDB's 6-month limit on keeping its data. */
export const DELETE_AFTER_MS = 90 * DAY_MS;

/** Whether data fetched at `fetchedAt` is younger than `maxAgeMs` at `now`. */
export function isFresh(fetchedAt: Date, now: Date, maxAgeMs: number): boolean {
  return now.getTime() - fetchedAt.getTime() < maxAgeMs;
}

/** When cached data fetched before then is deleted. */
export function deleteBefore(now: Date): Date {
  return new Date(now.getTime() - DELETE_AFTER_MS);
}

/** Each title once, with its `contentKey`. */
export function uniqueRefs(shows: ContentRef[]): [string, ContentRef][] {
  return [...new Map(shows.map((show) => [contentKey(show.kind, show.tmdbId), show]))];
}
