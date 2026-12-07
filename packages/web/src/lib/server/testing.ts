import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/libsql/migrator";
import type { DataContext } from "./context";
import { createDb } from "./db/client";
import { user } from "./db/schema";

const migrationsFolder = fileURLToPath(new URL("../../../drizzle", import.meta.url));

/**
 * A fresh in-memory database with the real migrations applied.
 * The clock starts at 2026-01-01T00:00:00.000Z and moves forward 1 second per call;
 * ids are `id-1`, `id-2`, …
 */
export async function createTestContext(): Promise<DataContext> {
  const db = createDb(":memory:");
  await migrate(db, { migrationsFolder });
  let ticks = 0;
  let ids = 0;
  return {
    db,
    now: () => new Date(Date.UTC(2026, 0, 1) + 1000 * ticks++),
    newId: () => `id-${++ids}`,
  };
}

export async function insertUser(
  ctx: DataContext,
  fields: { id: string; name: string; email: string; image?: string },
): Promise<void> {
  const at = new Date(Date.UTC(2025, 11, 1));
  await ctx.db.insert(user).values({ ...fields, createdAt: at, updatedAt: at });
}
