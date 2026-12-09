import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

/**
 * A database of data fetched from other services, kept apart from user data so it can be
 * cleared (or deleted outright) at any time.
 */
export type CacheDb = LibSQLDatabase<typeof schema>;

// Must match schema.ts. Created on open rather than migrated: the cache can always be rebuilt.
const CREATE_TABLES = `
CREATE TABLE IF NOT EXISTS tmdb_watch_providers_v2 (
  kind text NOT NULL,
  tmdb_id integer NOT NULL,
  region text NOT NULL,
  link text,
  offers text NOT NULL,
  fetched_at integer NOT NULL,
  PRIMARY KEY (kind, tmdb_id, region)
);
CREATE TABLE IF NOT EXISTS motn_links_v2 (
  kind text NOT NULL,
  tmdb_id integer NOT NULL,
  region text NOT NULL,
  options text NOT NULL,
  service_ids text NOT NULL,
  fetched_at integer NOT NULL,
  PRIMARY KEY (kind, tmdb_id, region)
);
CREATE TABLE IF NOT EXISTS tmdb_show_details_v2 (
  kind text NOT NULL,
  tmdb_id integer NOT NULL,
  genres text NOT NULL,
  status text,
  fetched_at integer NOT NULL,
  PRIMARY KEY (kind, tmdb_id)
);
`;

// v1 tables are TV only. Their rows are copied across as TV rather than fetched again, which
// would spend Movie of the Night quota.
const V1_TABLES = [
  {
    from: "tmdb_watch_providers_v1",
    to: "tmdb_watch_providers_v2",
    columns: "tmdb_id, region, link, offers, fetched_at",
  },
  {
    from: "motn_links_v1",
    to: "motn_links_v2",
    columns: "tmdb_id, region, options, service_ids, fetched_at",
  },
  {
    from: "tmdb_show_details_v1",
    to: "tmdb_show_details_v2",
    columns: "tmdb_id, genres, status, fetched_at",
  },
];

export async function openCacheDb(url: string, authToken?: string): Promise<CacheDb> {
  const client = createClient({ url, authToken });
  await client.executeMultiple(CREATE_TABLES);
  await moveV1Rows(client);
  return drizzle(client, { schema });
}

async function moveV1Rows(client: Client): Promise<void> {
  const { rows } = await client.execute({
    sql: `SELECT name FROM sqlite_master WHERE type = 'table' AND name IN (${V1_TABLES.map(() => "?").join(", ")})`,
    args: V1_TABLES.map((table) => table.from),
  });
  const present = new Set(rows.map((row) => row.name));
  for (const { from, to, columns } of V1_TABLES) {
    if (!present.has(from)) continue;
    try {
      await client.batch(
        [
          `INSERT OR IGNORE INTO ${to} (kind, ${columns}) SELECT 'tv', ${columns} FROM ${from}`,
          `DROP TABLE ${from}`,
        ],
        "write",
      );
    } catch {
      // Another instance moved them first.
    }
  }
}
