import { createClient } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema>;

/** libSQL enforces foreign keys by default, unlike stock SQLite, so no PRAGMA is needed. */
export function createDb(url: string, authToken?: string): Db {
  return drizzle(createClient({ url, authToken }), { schema });
}
