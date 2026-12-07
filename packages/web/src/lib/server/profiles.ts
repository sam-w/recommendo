import { eq } from "drizzle-orm";
import type { DataContext } from "./context";
import { profile } from "./db/schema";

export type Profile = typeof profile.$inferSelect;

export type HandleError = "invalid" | "reserved" | "taken";

// 3–30 characters of a–z, 0–9 and hyphens, not starting or ending with a hyphen.
const HANDLE_PATTERN = /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/;

// Handles that could pass for the site itself.
const RESERVED_HANDLES = new Set([
  "about",
  "admin",
  "api",
  "help",
  "recommendo",
  "root",
  "settings",
  "staff",
  "support",
  "system",
  "welcome",
]);

/** Lowercases and strips surrounding whitespace and a leading `@`. */
export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@/, "").toLowerCase();
}

/** Format and reserved-word check only; availability is checked by `setHandle`. */
export function checkHandle(handle: string): "invalid" | "reserved" | undefined {
  if (!HANDLE_PATTERN.test(handle)) return "invalid";
  if (RESERVED_HANDLES.has(handle)) return "reserved";
  return undefined;
}

/** A starting suggestion built from an email's local part, or "" if none is usable. */
export function suggestHandle(email: string): string {
  const local = email.split("@")[0] ?? "";
  const handle = local
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 30)
    .replace(/^-+|-+$/g, "");
  return checkHandle(handle) === undefined ? handle : "";
}

export async function getProfile(ctx: DataContext, userId: string): Promise<Profile | undefined> {
  return ctx.db.query.profile.findFirst({ where: eq(profile.userId, userId) });
}

/** Claims a handle for a user, or changes their existing one. */
export async function setHandle(
  ctx: DataContext,
  userId: string,
  rawHandle: string,
): Promise<{ ok: true; profile: Profile } | { ok: false; error: HandleError }> {
  const handle = normalizeHandle(rawHandle);
  const formatError = checkHandle(handle);
  if (formatError) return { ok: false, error: formatError };

  const owner = await ctx.db.query.profile.findFirst({ where: eq(profile.handle, handle) });
  if (owner && owner.userId !== userId) return { ok: false, error: "taken" };

  try {
    const [saved] = await ctx.db
      .insert(profile)
      .values({ userId, handle, createdAt: ctx.now() })
      .onConflictDoUpdate({ target: profile.userId, set: { handle } })
      .returning();
    if (!saved) throw new Error("Profile upsert returned no row");
    return { ok: true, profile: saved };
  } catch (error) {
    // Another request claimed the handle between the check above and the insert.
    if (isHandleUniqueViolation(error)) return { ok: false, error: "taken" };
    throw error;
  }
}

function isHandleUniqueViolation(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (e.message.includes("UNIQUE constraint failed: profile.handle")) return true;
  }
  return false;
}
