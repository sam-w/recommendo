import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { CONTENT_KINDS } from "../../content";
import type { TmdbContentDetails, WatchOffer } from "../tmdb/client";
import type { MotnOption } from "../watch/motn";

// Everything here can be fetched again. Table names carry a version: to change a table's shape,
// bump it in both the table and CREATE_TABLES (cache/client.ts) and drop the old table there.

export const tmdbWatchProviders = sqliteTable(
  "tmdb_watch_providers_v2",
  {
    kind: text("kind", { enum: CONTENT_KINDS }).notNull(),
    tmdbId: integer("tmdb_id").notNull(),
    region: text("region").notNull(),
    link: text("link"),
    offers: text("offers", { mode: "json" }).$type<WatchOffer[]>().notNull(),
    fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.kind, table.tmdbId, table.region] })],
);

// Movie of the Night's free plan allows 1,000 requests a month, so clearing this table costs quota.
export const motnLinks = sqliteTable(
  "motn_links_v2",
  {
    kind: text("kind", { enum: CONTENT_KINDS }).notNull(),
    tmdbId: integer("tmdb_id").notNull(),
    region: text("region").notNull(),
    options: text("options", { mode: "json" }).$type<MotnOption[]>().notNull(),
    /** The services TMDB listed when the links were fetched; a change triggers a refetch. */
    serviceIds: text("service_ids", { mode: "json" }).$type<string[]>().notNull(),
    fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.kind, table.tmdbId, table.region] })],
);

export const tmdbContentDetails = sqliteTable(
  "tmdb_show_details_v2",
  {
    kind: text("kind", { enum: CONTENT_KINDS }).notNull(),
    tmdbId: integer("tmdb_id").notNull(),
    genres: text("genres", { mode: "json" }).$type<TmdbContentDetails["genres"]>().notNull(),
    status: text("status"),
    fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.kind, table.tmdbId] })],
);
