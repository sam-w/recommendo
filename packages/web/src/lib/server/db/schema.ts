import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { CONTENT_KINDS } from "../../content";
import type { Rating } from "../../rating";
import { user } from "./auth-schema";

export * from "./auth-schema";

const httpUrlOrNull = (column: string) =>
  sql.raw(`${column} is null or ${column} like 'http://%' or ${column} like 'https://%'`);

export const profile = sqliteTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  handle: text("handle").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
});

export const recommendation = sqliteTable(
  "recommendation",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    /** The recommender's own words. */
    note: text("note"),
    /** The link the user pasted, if any. */
    url: text("url"),
    /** Primary source id (`tmdb/sources.ts`) when `url` is on one, e.g. "netflix". */
    service: text("service"),
    /** The description the user chose: the service's or TMDB's. */
    description: text("description"),
    imageUrl: text("image_url"),
    kind: text("kind", { enum: CONTENT_KINDS }).notNull().default("tv"),
    tmdbId: integer("tmdb_id"),
    /** YYYY-MM-DD, from TMDB: a series' first air date or a movie's release date. */
    releaseDate: text("first_air_date"),
    /** When the user marked it consumed, which puts it on Recommended; null while it's To consume. */
    consumedAt: integer("consumed_at", { mode: "timestamp_ms" }),
    /** Only on Recommended: content not yet consumed can't be rated. */
    rating: integer("rating").$type<Rating>(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("recommendation_user_created_idx").on(table.userId, table.createdAt),
    // One recommendation per title per user; TMDB ids are only unique within a kind. Rows
    // without a TMDB id are not constrained, because SQLite treats NULLs as distinct.
    uniqueIndex("recommendation_user_kind_tmdb_unique").on(table.userId, table.kind, table.tmdbId),
    // Stops `javascript:` and other schemes reaching an href even if app validation is bypassed.
    check("recommendation_url_scheme_check", httpUrlOrNull("url")),
    check("recommendation_image_url_scheme_check", httpUrlOrNull("image_url")),
    check(
      "recommendation_rating_consumed_check",
      sql.raw("rating is null or consumed_at is not null"),
    ),
  ],
);

/** One row per user, created the first time they change a preference. */
export const preferences = sqliteTable("preferences", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  /** Service ids (`watch/services.ts`, or `tmdb-<id>` for unmapped providers) the user hid. */
  hiddenServices: text("hidden_services", { mode: "json" })
    .$type<string[]>()
    .notNull()
    .default(sql`'[]'`),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

/** A device that accepted push notifications. Push services give each device its own endpoint. */
export const pushSubscription = sqliteTable(
  "push_subscription",
  {
    endpoint: text("endpoint").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** The device's encryption keys, base64url, as the browser gives them. */
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("push_subscription_user_idx").on(table.userId)],
);
