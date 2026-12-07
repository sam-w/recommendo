import { and, desc, eq } from "drizzle-orm";
import type { DataContext } from "./context";
import { profile, recommendation, user } from "./db/schema";
import { normalizeHandle } from "./profiles";
import { primarySourceFor } from "./tmdb/sources";

export type Recommendation = Omit<typeof recommendation.$inferSelect, "userId">;

/** Values as they arrive from a form: missing, empty or untrimmed. */
export type RecommendationInput = {
  title?: string | null;
  note?: string | null;
  url?: string | null;
  description?: string | null;
  imageUrl?: string | null;
  tmdbId?: string | number | null;
  firstAirDate?: string | null;
};

type Field = keyof RecommendationInput;
export type FieldError = "required" | "too_long" | "invalid";
export type FieldErrors = Partial<Record<Field, FieldError>>;

type ValidInput = {
  title: string;
  note: string | null;
  url: string | null;
  service: string | null;
  description: string | null;
  imageUrl: string | null;
  tmdbId: number | null;
  firstAirDate: string | null;
};

export type SaveResult =
  | { ok: true; recommendation: Recommendation }
  | { ok: false; reason: "invalid"; errors: FieldErrors }
  | { ok: false; reason: "duplicate"; existingId: string }
  | { ok: false; reason: "not_found" };

export type PublicList = {
  handle: string;
  name: string;
  image: string | null;
  items: Recommendation[];
};

const MAX_LENGTH = {
  title: 200,
  note: 2000,
  url: 2048,
  description: 4000,
  imageUrl: 2048,
} as const;

const columns = {
  id: recommendation.id,
  title: recommendation.title,
  note: recommendation.note,
  url: recommendation.url,
  service: recommendation.service,
  description: recommendation.description,
  imageUrl: recommendation.imageUrl,
  tmdbId: recommendation.tmdbId,
  firstAirDate: recommendation.firstAirDate,
  createdAt: recommendation.createdAt,
  updatedAt: recommendation.updatedAt,
};

export function validateRecommendation(
  input: RecommendationInput,
): { ok: true; value: ValidInput } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const text = (field: Exclude<Field, "tmdbId">): string | null => input[field]?.trim() || null;

  const title = text("title");
  if (!title) errors.title = "required";
  else if (title.length > MAX_LENGTH.title) errors.title = "too_long";

  const note = optionalText(input, "note", errors);
  const description = optionalText(input, "description", errors);

  const tmdbId = positiveInteger(input.tmdbId);
  if (tmdbId === INVALID) errors.tmdbId = "invalid";

  const firstAirDate = text("firstAirDate");
  if (firstAirDate && !isIsoDate(firstAirDate)) errors.firstAirDate = "invalid";

  const url = httpUrl(text("url"));
  if (url === INVALID) errors.url = "invalid";
  else if (url && url.length > MAX_LENGTH.url) errors.url = "too_long";

  const imageUrl = httpUrl(text("imageUrl"));
  if (imageUrl === INVALID) errors.imageUrl = "invalid";
  else if (imageUrl && imageUrl.length > MAX_LENGTH.imageUrl) errors.imageUrl = "too_long";

  // The first four conditions repeat checks above so TypeScript narrows the types.
  if (
    !title ||
    url === INVALID ||
    imageUrl === INVALID ||
    tmdbId === INVALID ||
    Object.keys(errors).length > 0
  ) {
    return { ok: false, errors };
  }
  // Derived from the link rather than taken from the form.
  const service = url ? (primarySourceFor(new URL(url))?.id ?? null) : null;
  return {
    ok: true,
    value: { title, note, url, service, description, imageUrl, tmdbId, firstAirDate },
  };
}

/** The user's list, newest first. */
export async function listRecommendations(
  ctx: DataContext,
  userId: string,
): Promise<Recommendation[]> {
  return ctx.db
    .select(columns)
    .from(recommendation)
    .where(eq(recommendation.userId, userId))
    .orderBy(desc(recommendation.createdAt), desc(recommendation.id));
}

export async function createRecommendation(
  ctx: DataContext,
  userId: string,
  input: RecommendationInput,
): Promise<SaveResult> {
  const valid = validateRecommendation(input);
  if (!valid.ok) return { ok: false, reason: "invalid", errors: valid.errors };

  const existingId = await findSameShow(ctx, userId, valid.value.tmdbId);
  if (existingId) return { ok: false, reason: "duplicate", existingId };

  const now = ctx.now();
  try {
    const [saved] = await ctx.db
      .insert(recommendation)
      .values({ ...valid.value, id: ctx.newId(), userId, createdAt: now, updatedAt: now })
      .returning(columns);
    if (!saved) throw new Error("Recommendation insert returned no row");
    return { ok: true, recommendation: saved };
  } catch (error) {
    return duplicateAfterRace(ctx, userId, valid.value.tmdbId, error);
  }
}

/** Replaces every editable field. Only the owner can update; anyone else gets `not_found`. */
export async function updateRecommendation(
  ctx: DataContext,
  userId: string,
  id: string,
  input: RecommendationInput,
): Promise<SaveResult> {
  const valid = validateRecommendation(input);
  if (!valid.ok) return { ok: false, reason: "invalid", errors: valid.errors };

  const existingId = await findSameShow(ctx, userId, valid.value.tmdbId);
  if (existingId && existingId !== id) return { ok: false, reason: "duplicate", existingId };

  try {
    const [saved] = await ctx.db
      .update(recommendation)
      .set({ ...valid.value, updatedAt: ctx.now() })
      .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)))
      .returning(columns);
    return saved ? { ok: true, recommendation: saved } : { ok: false, reason: "not_found" };
  } catch (error) {
    return duplicateAfterRace(ctx, userId, valid.value.tmdbId, error);
  }
}

/**
 * Changes only the recommender's note and the chosen description; empty clears them. Only the
 * owner can update; anyone else gets `not_found`.
 */
export async function updateNoteAndDescription(
  ctx: DataContext,
  userId: string,
  id: string,
  input: Pick<RecommendationInput, "note" | "description">,
): Promise<SaveResult> {
  const errors: FieldErrors = {};
  const note = optionalText(input, "note", errors);
  const description = optionalText(input, "description", errors);
  if (Object.keys(errors).length > 0) return { ok: false, reason: "invalid", errors };

  const [saved] = await ctx.db
    .update(recommendation)
    .set({ note, description, updatedAt: ctx.now() })
    .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)))
    .returning(columns);
  return saved ? { ok: true, recommendation: saved } : { ok: false, reason: "not_found" };
}

/** Returns false if the item doesn't exist or belongs to someone else. */
export async function deleteRecommendation(
  ctx: DataContext,
  userId: string,
  id: string,
): Promise<boolean> {
  const deleted = await ctx.db
    .delete(recommendation)
    .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)))
    .returning({ id: recommendation.id });
  return deleted.length > 0;
}

/** The read-only list shown at `/@handle`, or undefined if no one has that handle. */
export async function getPublicList(
  ctx: DataContext,
  rawHandle: string,
): Promise<PublicList | undefined> {
  const [owner] = await ctx.db
    .select({ userId: user.id, handle: profile.handle, name: user.name, image: user.image })
    .from(profile)
    .innerJoin(user, eq(user.id, profile.userId))
    .where(eq(profile.handle, normalizeHandle(rawHandle)));
  if (!owner) return undefined;

  const { userId, ...rest } = owner;
  return { ...rest, items: await listRecommendations(ctx, userId) };
}

/** The id of the user's existing recommendation of this TMDB show, if any. */
async function findSameShow(
  ctx: DataContext,
  userId: string,
  tmdbId: number | null,
): Promise<string | undefined> {
  if (tmdbId === null) return undefined;
  const [row] = await ctx.db
    .select({ id: recommendation.id })
    .from(recommendation)
    .where(and(eq(recommendation.userId, userId), eq(recommendation.tmdbId, tmdbId)));
  return row?.id;
}

/** Another request saved the same show between the duplicate check and this write. */
async function duplicateAfterRace(
  ctx: DataContext,
  userId: string,
  tmdbId: number | null,
  error: unknown,
): Promise<SaveResult> {
  const existingId = isSameShowViolation(error)
    ? await findSameShow(ctx, userId, tmdbId)
    : undefined;
  if (!existingId) throw error;
  return { ok: false, reason: "duplicate", existingId };
}

function isSameShowViolation(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (
      e.message.includes("UNIQUE constraint failed: recommendation.user_id, recommendation.tmdb_id")
    ) {
      return true;
    }
  }
  return false;
}

/** Trimmed text, null when empty; records `too_long` in `errors`. */
function optionalText(
  input: Pick<RecommendationInput, "note" | "description">,
  field: "note" | "description",
  errors: FieldErrors,
): string | null {
  const value = input[field]?.trim() || null;
  if (value && value.length > MAX_LENGTH[field]) errors[field] = "too_long";
  return value;
}

const INVALID = Symbol("invalid");

function positiveInteger(
  value: string | number | null | undefined,
): number | null | typeof INVALID {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  if (text === "") return null;
  return /^[1-9]\d{0,9}$/.test(text) ? Number(text) : INVALID;
}

/** A real calendar date written as YYYY-MM-DD. */
function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Normalised http(s) URL, null when empty, or INVALID. */
function httpUrl(value: string | null): string | null | typeof INVALID {
  if (!value) return null;
  if (!URL.canParse(value)) return INVALID;
  const url = new URL(value);
  return url.protocol === "http:" || url.protocol === "https:" ? url.href : INVALID;
}
