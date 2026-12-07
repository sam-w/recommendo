import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

/**
 * A database of data fetched from other services, kept apart from user data so it can be
 * cleared (or deleted outright) at any time.
 */
export type CacheDb = LibSQLDatabase<typeof schema>;

// Must match schema.ts. Created on open rather than migrated: the cache can always be rebuilt.
const CREATE_TABLES = `
CREATE TABLE IF NOT EXISTS tmdb_watch_providers_v1 (
  tmdb_id integer NOT NULL,
  region text NOT NULL,
  link text,
  offers text NOT NULL,
  fetched_at integer NOT NULL,
  PRIMARY KEY (tmdb_id, region)
);
CREATE TABLE IF NOT EXISTS motn_links_v1 (
  tmdb_id integer NOT NULL,
  region text NOT NULL,
  options text NOT NULL,
  service_ids text NOT NULL,
  fetched_at integer NOT NULL,
  PRIMARY KEY (tmdb_id, region)
);
CREATE TABLE IF NOT EXISTS tmdb_show_details_v1 (
  tmdb_id integer PRIMARY KEY NOT NULL,
  genres text NOT NULL,
  status text,
  fetched_at integer NOT NULL
);
`;

export async function openCacheDb(url: string, authToken?: string): Promise<CacheDb> {
  const client = createClient({ url, authToken });
  await client.executeMultiple(CREATE_TABLES);
  return drizzle(client, { schema });
}
