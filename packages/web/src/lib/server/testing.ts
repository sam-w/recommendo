import { fileURLToPath } from "node:url";
import { isRedirect, type Cookies } from "@sveltejs/kit";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { authOptions } from "./auth/options";
import { migrate } from "drizzle-orm/libsql/migrator";
import type { DataContext } from "./context";
import { createDb, type Db } from "./db/client";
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

/** What `hooks.server.ts` puts in `locals` for a signed-in user. Only the fields routes read. */
export function signedInLocals(userId: string, email: string): App.Locals {
  const at = new Date(Date.UTC(2026, 0, 1));
  return {
    user: { id: userId, email, name: "Test", emailVerified: true, createdAt: at, updatedAt: at },
    session: {
      id: `session-${userId}`,
      userId,
      token: `token-${userId}`,
      expiresAt: new Date(Date.UTC(2026, 1, 1)),
      createdAt: at,
      updatedAt: at,
    },
  };
}

/** The location `run` redirected to; fails if it did not redirect. */
export async function redirectLocation(run: () => unknown): Promise<string> {
  try {
    await run();
  } catch (error) {
    if (isRedirect(error)) return error.location;
    throw error;
  }
  throw new Error("Expected a redirect");
}

/** Just enough of SvelteKit's `cookies` for routes and preferences; `jar` holds what was set. */
export function fakeCookies(initial: Record<string, string> = {}) {
  const jar = new Map(Object.entries(initial));
  const cookies: Pick<Cookies, "get" | "set" | "delete"> = {
    get: (name) => jar.get(name),
    set: (name, value) => void jar.set(name, value),
    delete: (name) => void jar.delete(name),
  };
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- callers use only these methods
  return { jar, cookies: cookies as Cookies };
}

/** A load or action event holding only the fields the route under test reads. */
export function partialEvent<E>(fields: Partial<E>): E {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the route reads only `fields`
  return fields as E;
}

/** The app's Better Auth options on `db`, with `testUtils` for creating users and sessions. */
export function createTestAuth(db: Db) {
  return betterAuth({
    ...authOptions({
      db,
      baseURL: "http://localhost:5173",
      secret: "test-secret-at-least-32-characters-long",
      google: { clientId: "google-client-id", clientSecret: "google-client-secret" },
    }),
    plugins: [testUtils()],
  });
}

export type TestAuth = ReturnType<typeof createTestAuth>;
