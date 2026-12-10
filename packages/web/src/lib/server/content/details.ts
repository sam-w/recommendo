import { inArray, lt } from "drizzle-orm";
import { contentKey, type ContentRef } from "../../content";
import type { CacheDb } from "../cache/client";
import { DAY_MS, deleteBefore, isFresh, uniqueRefs } from "../cache/freshness";
import { tmdbContentDetails } from "../cache/schema";
import { mapWithLimit } from "../map-with-limit";
import type { TmdbClient, TmdbContentDetails } from "../tmdb/client";

export type ContentDetails = TmdbContentDetails;

export type ContentDetailsDeps = {
  cache: CacheDb;
  now: () => Date;
  tmdb: Pick<TmdbClient, "getDetails">;
};

// Genres and status change rarely.
const MAX_AGE_MS = 7 * DAY_MS;
const MAX_CONCURRENT_TITLES = 4;

/**
 * Each title's genres and status, by `contentKey`, or null if they have never been fetched. Stale
 * data is refreshed; if a refresh fails the older data is used.
 */
export async function getContentDetails(
  deps: ContentDetailsDeps,
  refs: ContentRef[],
): Promise<Record<string, ContentDetails | null>> {
  const now = deps.now();
  await deps.cache
    .delete(tmdbContentDetails)
    .where(lt(tmdbContentDetails.fetchedAt, deleteBefore(now)));
  const unique = uniqueRefs(refs);
  if (unique.length === 0) return {};

  // Rows for the same ids in another kind come too, and are ignored.
  const rows = await deps.cache
    .select()
    .from(tmdbContentDetails)
    .where(
      inArray(
        tmdbContentDetails.tmdbId,
        unique.map(([, ref]) => ref.tmdbId),
      ),
    );
  const cached = new Map(rows.map((row) => [contentKey(row.kind, row.tmdbId), row]));

  const entries = await mapWithLimit(
    unique,
    MAX_CONCURRENT_TITLES,
    async ([key, ref]) => [key, await currentDetails(deps, ref, cached.get(key), now)] as const,
  );
  return Object.fromEntries(entries);
}

async function currentDetails(
  deps: ContentDetailsDeps,
  { kind, tmdbId }: ContentRef,
  cached: typeof tmdbContentDetails.$inferSelect | undefined,
  now: Date,
): Promise<ContentDetails | null> {
  if (cached && isFresh(cached.fetchedAt, now, MAX_AGE_MS)) return pick(cached);
  try {
    // A title TMDB doesn't know is cached without genres or status, so it isn't asked for again this week.
    const { genres, status } = (await deps.tmdb.getDetails(kind, tmdbId)) ?? {
      genres: [],
      status: null,
    };
    await deps.cache
      .insert(tmdbContentDetails)
      .values({ kind, tmdbId, genres, status, fetchedAt: now })
      .onConflictDoUpdate({
        target: [tmdbContentDetails.kind, tmdbContentDetails.tmdbId],
        set: { genres, status, fetchedAt: now },
      });
    return { genres, status };
  } catch {
    return cached ? pick(cached) : null;
  }
}

function pick({ genres, status }: ContentDetails): ContentDetails {
  return { genres, status };
}
