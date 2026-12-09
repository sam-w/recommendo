import { inArray, lt } from "drizzle-orm";
import { contentKey, type ContentRef } from "../../content";
import type { CacheDb } from "../cache/client";
import { tmdbShowDetails } from "../cache/schema";
import { mapWithLimit } from "../map-with-limit";
import type { TmdbClient, TmdbShowDetails } from "../tmdb/client";

export type ShowDetails = TmdbShowDetails;

export type ShowDetailsDeps = {
  cache: CacheDb;
  now: () => Date;
  tmdb: Pick<TmdbClient, "getDetails">;
};

const DAY_MS = 24 * 60 * 60 * 1000;
// Genres and status change rarely.
const MAX_AGE_MS = 7 * DAY_MS;
// Inside TMDB's 6-month limit on keeping its data.
const DELETE_AFTER_MS = 90 * DAY_MS;
const MAX_CONCURRENT_SHOWS = 4;

/**
 * Each show's genres and status, by `contentKey`, or null if they have never been fetched. Stale
 * data is refreshed; if a refresh fails the older data is used.
 */
export async function getShowDetails(
  deps: ShowDetailsDeps,
  shows: ContentRef[],
): Promise<Record<string, ShowDetails | null>> {
  const now = deps.now();
  await deps.cache
    .delete(tmdbShowDetails)
    .where(lt(tmdbShowDetails.fetchedAt, new Date(now.getTime() - DELETE_AFTER_MS)));
  const unique = [...new Map(shows.map((show) => [contentKey(show.kind, show.tmdbId), show]))];
  if (unique.length === 0) return {};

  // Rows for the same ids in another kind come too, and are ignored.
  const rows = await deps.cache
    .select()
    .from(tmdbShowDetails)
    .where(
      inArray(
        tmdbShowDetails.tmdbId,
        unique.map(([, show]) => show.tmdbId),
      ),
    );
  const cached = new Map(rows.map((row) => [contentKey(row.kind, row.tmdbId), row]));

  const entries = await mapWithLimit(
    unique,
    MAX_CONCURRENT_SHOWS,
    async ([key, show]) => [key, await currentDetails(deps, show, cached.get(key), now)] as const,
  );
  return Object.fromEntries(entries);
}

async function currentDetails(
  deps: ShowDetailsDeps,
  { kind, tmdbId }: ContentRef,
  cached: typeof tmdbShowDetails.$inferSelect | undefined,
  now: Date,
): Promise<ShowDetails | null> {
  if (cached && now.getTime() - cached.fetchedAt.getTime() < MAX_AGE_MS) return pick(cached);
  try {
    // A show TMDB doesn't know is cached without genres or status, so it isn't asked for again this week.
    const { genres, status } = (await deps.tmdb.getDetails(kind, tmdbId)) ?? {
      genres: [],
      status: null,
    };
    await deps.cache
      .insert(tmdbShowDetails)
      .values({ kind, tmdbId, genres, status, fetchedAt: now })
      .onConflictDoUpdate({
        target: [tmdbShowDetails.kind, tmdbShowDetails.tmdbId],
        set: { genres, status, fetchedAt: now },
      });
    return { genres, status };
  } catch {
    return cached ? pick(cached) : null;
  }
}

function pick({ genres, status }: ShowDetails): ShowDetails {
  return { genres, status };
}
