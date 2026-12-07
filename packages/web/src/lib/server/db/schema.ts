import { sql } from "drizzle-orm";
import { check, index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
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
    url: text("url"),
    note: text("note"),
    imageUrl: text("image_url"),
    siteName: text("site_name"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("recommendation_user_created_idx").on(table.userId, table.createdAt),
    // Stops `javascript:` and other schemes reaching an href even if app validation is bypassed.
    check("recommendation_url_scheme_check", httpUrlOrNull("url")),
    check("recommendation_image_url_scheme_check", httpUrlOrNull("image_url")),
  ],
);
