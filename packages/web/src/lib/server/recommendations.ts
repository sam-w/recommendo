import { and, desc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import { DEFAULT_KIND, isContentKind, type ContentKind } from "../content";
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
  /** A `ContentKind`; TV when missing. */
  kind?: string | null;
  tmdbId?: string | number | null;
  releaseDate?: string | null;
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
  kind: ContentKind;
  tmdbId: number | null;
  releaseDate: string | null;
};

export type SaveResult =
  | { ok: true; recommendation: Recommendation }
  | { ok: false; reason: "invalid"; errors: FieldErrors }
  | {
      ok: false;
      reason: "duplicate";
      existingId: string;
      existingConsumed: boolean;
      existingKind: ContentKind;
    }
  | { ok: false; reason: "not_found" };

/** Which list to read: Recommended (`true`), To consume (`false`), or both when left out. */
export type ListFilter = { consumed?: boolean };

/** Whether a new item starts on Recommended; it goes on To consume unless `consumed` is true. */
export type CreateOptions = { consumed?: boolean };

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
  kind: recommendation.kind,
  tmdbId: recommendation.tmdbId,
  releaseDate: recommendation.releaseDate,
  consumedAt: recommendation.consumedAt,
  createdAt: recommendation.createdAt,
  updatedAt: recommendation.updatedAt,
};

export function validateRecommendation(
  input: RecommendationInput,
): { ok: true; value: ValidInput } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const text = (field: Exclude<Field, "tmdbId">): string | null => input[field]?.trim() || null;

  const kind = text("kind") ?? DEFAULT_KIND;
  if (!isContentKind(kind)) errors.kind = "invalid";

  const title = text("title");
  if (!title) errors.title = "required";
  else if (title.length > MAX_LENGTH.title) errors.title = "too_long";

  const note = optionalText(input, "note", errors);
  const description = optionalText(input, "description", errors);

  const tmdbId = positiveInteger(input.tmdbId);
  if (tmdbId === INVALID) errors.tmdbId = "invalid";

  const releaseDate = text("releaseDate");
  if (releaseDate && !isIsoDate(releaseDate)) errors.releaseDate = "invalid";

  const url = httpUrl(text("url"));
  if (url === INVALID) errors.url = "invalid";
  else if (url && url.length > MAX_LENGTH.url) errors.url = "too_long";

  const imageUrl = httpUrl(text("imageUrl"));
  if (imageUrl === INVALID) errors.imageUrl = "invalid";
  else if (imageUrl && imageUrl.length > MAX_LENGTH.imageUrl) errors.imageUrl = "too_long";

  // The first five conditions repeat checks above so TypeScript narrows the types.
  if (
    !title ||
    !isContentKind(kind) ||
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
    value: { title, note, url, service, description, imageUrl, kind, tmdbId, releaseDate },
  };
}

/** The user's items, newest first: on Recommended, by when each was consumed; otherwise by when added. */
export async function listRecommendations(
  ctx: DataContext,
  userId: string,
  { consumed }: ListFilter = {},
): Promise<Recommendation[]> {
  const conditions: SQL[] = [eq(recommendation.userId, userId)];
  if (consumed === true) conditions.push(isNotNull(recommendation.consumedAt));
  if (consumed === false) conditions.push(isNull(recommendation.consumedAt));
  return ctx.db
    .select(columns)
    .from(recommendation)
    .where(and(...conditions))
    .orderBy(
      ...(consumed ? [desc(recommendation.consumedAt)] : []),
      desc(recommendation.createdAt),
      desc(recommendation.id),
    );
}

export async function createRecommendation(
  ctx: DataContext,
  userId: string,
  input: RecommendationInput,
  { consumed = false }: CreateOptions = {},
): Promise<SaveResult> {
  const valid = validateRecommendation(input);
  if (!valid.ok) return { ok: false, reason: "invalid", errors: valid.errors };

  const existing = await findSameShow(ctx, userId, valid.value);
  if (existing) return duplicate(existing);

  const now = ctx.now();
  try {
    const [saved] = await ctx.db
      .insert(recommendation)
      .values({
        ...valid.value,
        id: ctx.newId(),
        userId,
        consumedAt: consumed ? now : null,
        createdAt: now,
        updatedAt: now,
      })
      .returning(columns);
    if (!saved) throw new Error("Recommendation insert returned no row");
    return { ok: true, recommendation: saved };
  } catch (error) {
    return duplicateAfterRace(ctx, userId, valid.value, error);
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

  const existing = await findSameShow(ctx, userId, valid.value);
  if (existing && existing.id !== id) return duplicate(existing);

  try {
    const [saved] = await ctx.db
      .update(recommendation)
      .set({ ...valid.value, updatedAt: ctx.now() })
      .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)))
      .returning(columns);
    return saved ? { ok: true, recommendation: saved } : { ok: false, reason: "not_found" };
  } catch (error) {
    return duplicateAfterRace(ctx, userId, valid.value, error);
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

/**
 * Moves the item to Recommended (`consumed`) or back to To consume. Returns undefined if the item
 * doesn't exist or belongs to someone else.
 */
export async function setConsumed(
  ctx: DataContext,
  userId: string,
  id: string,
  consumed: boolean,
): Promise<Recommendation | undefined> {
  const now = ctx.now();
  const [saved] = await ctx.db
    .update(recommendation)
    .set({ consumedAt: consumed ? now : null, updatedAt: now })
    .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)))
    .returning(columns);
  return saved;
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
  filter: ListFilter = {},
): Promise<PublicList | undefined> {
  const [owner] = await ctx.db
    .select({ userId: user.id, handle: profile.handle, name: user.name, image: user.image })
    .from(profile)
    .innerJoin(user, eq(user.id, profile.userId))
    .where(eq(profile.handle, normalizeHandle(rawHandle)));
  if (!owner) return undefined;

  const { userId, ...rest } = owner;
  return { ...rest, items: await listRecommendations(ctx, userId, filter) };
}

type ShowKey = { kind: ContentKind; tmdbId: number | null };
type SameShow = { id: string; consumed: boolean; kind: ContentKind };

/** The user's existing item for this TMDB title, if any, and which list it's on. */
async function findSameShow(
  ctx: DataContext,
  userId: string,
  { kind, tmdbId }: ShowKey,
): Promise<SameShow | undefined> {
  if (tmdbId === null) return undefined;
  const [row] = await ctx.db
    .select({ id: recommendation.id, consumedAt: recommendation.consumedAt })
    .from(recommendation)
    .where(
      and(
        eq(recommendation.userId, userId),
        eq(recommendation.kind, kind),
        eq(recommendation.tmdbId, tmdbId),
      ),
    );
  return row && { id: row.id, consumed: row.consumedAt !== null, kind };
}

function duplicate(existing: SameShow): SaveResult {
  return {
    ok: false,
    reason: "duplicate",
    existingId: existing.id,
    existingConsumed: existing.consumed,
    existingKind: existing.kind,
  };
}

/** Another request saved the same show between the duplicate check and this write. */
async function duplicateAfterRace(
  ctx: DataContext,
  userId: string,
  show: ShowKey,
  error: unknown,
): Promise<SaveResult> {
  const existing = isSameShowViolation(error) ? await findSameShow(ctx, userId, show) : undefined;
  if (!existing) throw error;
  return duplicate(existing);
}

function isSameShowViolation(error: unknown): boolean {
  for (let e = error; e instanceof Error; e = e.cause) {
    if (
      e.message.includes(
        "UNIQUE constraint failed: recommendation.user_id, recommendation.kind, recommendation.tmdb_id",
      )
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
