import { CACHE_DATABASE_AUTH_TOKEN, CACHE_DATABASE_URL } from "$app/env/private";
import { openCacheDb, type CacheDb } from "./client";

let opened: Promise<CacheDb> | undefined;

/** The cache database, opened (and its tables created) on first use. */
export function cacheDb(): Promise<CacheDb> {
  opened ??= openCacheDb(CACHE_DATABASE_URL, CACHE_DATABASE_AUTH_TOKEN).catch((error: unknown) => {
    opened = undefined;
    throw error;
  });
  return opened;
}
