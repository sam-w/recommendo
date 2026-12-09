import { and, asc, desc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { DEFAULT_KIND, isContentKind, type ContentKind } from "../content";
import { CLOSE_TO_PERFECTION, GOD_TIER, GOD_TIER_LIMIT, isRating, type Rating } from "../rating";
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

/** A rating as it arrives from a form: "1" to "3", or missing or empty for none. */
export type RatingInput = string | number | null | undefined;

type Field = keyof RecommendationInput | "rating";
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
  | { ok: false; reason: "god_tier_full"; kind: ContentKind; godTier: GodTierItem[] }
  | { ok: false; reason: "not_found" };

/** A God-tier item on the user's Recommended list. */
export type GodTierItem = { id: string; title: string; kind: ContentKind };

/**
 * A rating, and which God-tier item of the same kind drops to Close to Perfection to make room
 * when God-tier is full.
 */
export type RatingChoice = { rating?: RatingInput; demoteId?: string | null };

/** Which list to read: Recommended (`true`), To consume (`false`), or both when left out. */
export type ListFilter = { consumed?: boolean };

/**
 * Whether a new item starts on Recommended; it goes on To consume unless `consumed` is true. Only
 * an item on Recommended keeps its rating.
 */
export type CreateOptions = RatingChoice & { consumed?: boolean };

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
  rating: recommendation.rating,
  createdAt: recommendation.createdAt,
  updatedAt: recommendation.updatedAt,
};

export function validateRecommendation(
  input: RecommendationInput,
): { ok: true; value: ValidInput } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};
  const text = (field: Exclude<keyof RecommendationInput, "tmdbId">): string | null =>
    input[field]?.trim() || null;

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
  { consumed = false, ...choice }: CreateOptions = {},
): Promise<SaveResult> {
  const valid = validateRecommendation(input);
  const errors: FieldErrors = valid.ok ? {} : { ...valid.errors };
  const rating = consumed ? ratingFrom(choice.rating, errors) : null;
  if (!valid.ok || Object.keys(errors).length > 0) return { ok: false, reason: "invalid", errors };

  const existing = await findSameShow(ctx, userId, valid.value);
  if (existing) return duplicate(existing);

  const room = await roomFor(ctx, userId, { kind: valid.value.kind, rating }, choice.demoteId);
  if (!room.ok) return room.full;

  const now = ctx.now();
  try {
    const [saved] = await writeAfter(
      ctx,
      room.demote,
      ctx.db
        .insert(recommendation)
        .values({
          ...valid.value,
          id: ctx.newId(),
          userId,
          consumedAt: consumed ? now : null,
          rating,
          createdAt: now,
          updatedAt: now,
        })
        .returning(columns),
    );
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
 * Moves the item to Recommended (`consumed`) with the chosen rating, or back to To consume, which
 * clears its rating. Only the owner can move it; anyone else gets `not_found`.
 */
export async function setConsumed(
  ctx: DataContext,
  userId: string,
  id: string,
  consumed: boolean,
  choice: RatingChoice = {},
): Promise<SaveResult> {
  const errors: FieldErrors = {};
  const rating = consumed ? ratingFrom(choice.rating, errors) : null;
  if (Object.keys(errors).length > 0) return { ok: false, reason: "invalid", errors };

  const item = await findOwn(ctx, userId, id);
  if (!item) return { ok: false, reason: "not_found" };
  const room = await roomFor(ctx, userId, { id, kind: item.kind, rating }, choice.demoteId);
  if (!room.ok) return room.full;

  const now = ctx.now();
  const [saved] = await writeAfter(
    ctx,
    room.demote,
    ctx.db
      .update(recommendation)
      .set({ consumedAt: consumed ? now : null, rating, updatedAt: now })
      .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)))
      .returning(columns),
  );
  return saved ? { ok: true, recommendation: saved } : { ok: false, reason: "not_found" };
}

/**
 * Rates an item on Recommended, or clears its rating. Only the owner can rate it; anyone else, or
 * an item on To consume, gets `not_found`.
 */
export async function setRating(
  ctx: DataContext,
  userId: string,
  id: string,
  choice: RatingChoice,
): Promise<SaveResult> {
  const errors: FieldErrors = {};
  const rating = ratingFrom(choice.rating, errors);
  if (Object.keys(errors).length > 0) return { ok: false, reason: "invalid", errors };

  const item = await findOwn(ctx, userId, id);
  if (!item?.consumed) return { ok: false, reason: "not_found" };
  const room = await roomFor(ctx, userId, { id, kind: item.kind, rating }, choice.demoteId);
  if (!room.ok) return room.full;

  const [saved] = await writeAfter(
    ctx,
    room.demote,
    ctx.db
      .update(recommendation)
      .set({ rating, updatedAt: ctx.now() })
      .where(
        and(
          eq(recommendation.id, id),
          eq(recommendation.userId, userId),
          isNotNull(recommendation.consumedAt),
        ),
      )
      .returning(columns),
  );
  return saved ? { ok: true, recommendation: saved } : { ok: false, reason: "not_found" };
}

/** The user's God-tier items, both kinds, by title. */
export async function listGodTier(ctx: DataContext, userId: string): Promise<GodTierItem[]> {
  return ctx.db
    .select({ id: recommendation.id, title: recommendation.title, kind: recommendation.kind })
    .from(recommendation)
    .where(and(eq(recommendation.userId, userId), eq(recommendation.rating, GOD_TIER)))
    .orderBy(asc(recommendation.title), asc(recommendation.id));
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

async function findOwn(
  ctx: DataContext,
  userId: string,
  id: string,
): Promise<{ kind: ContentKind; consumed: boolean } | undefined> {
  const [row] = await ctx.db
    .select({ kind: recommendation.kind, consumedAt: recommendation.consumedAt })
    .from(recommendation)
    .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId)));
  return row && { kind: row.kind, consumed: row.consumedAt !== null };
}

type Room =
  | { ok: true; demote: BatchItem<"sqlite"> | null }
  | { ok: false; full: Extract<SaveResult, { reason: "god_tier_full" }> };

/**
 * Whether the item (`id`, or a new one) can have `rating`. God-tier allows `GOD_TIER_LIMIT` items
 * of each kind; when full, `demoteId` must name one of them, and `demote` drops it to Close to
 * Perfection.
 */
async function roomFor(
  ctx: DataContext,
  userId: string,
  item: { id?: string; kind: ContentKind; rating: Rating | null },
  demoteId: string | null | undefined,
): Promise<Room> {
  if (item.rating !== GOD_TIER) return { ok: true, demote: null };
  const others = (await listGodTier(ctx, userId)).filter(
    (other) => other.kind === item.kind && other.id !== item.id,
  );
  if (others.length < GOD_TIER_LIMIT) return { ok: true, demote: null };
  if (others.length > GOD_TIER_LIMIT || !others.some((other) => other.id === demoteId)) {
    return {
      ok: false,
      full: { ok: false, reason: "god_tier_full", kind: item.kind, godTier: others },
    };
  }
  const demote = ctx.db
    .update(recommendation)
    .set({ rating: CLOSE_TO_PERFECTION, updatedAt: ctx.now() })
    .where(and(eq(recommendation.id, demoteId ?? ""), eq(recommendation.userId, userId)));
  return { ok: true, demote };
}

/** Runs `write`, after `demote` in the same batch when there is one, so neither happens alone. */
async function writeAfter(
  ctx: DataContext,
  demote: BatchItem<"sqlite"> | null,
  write: BatchItem<"sqlite"> & PromiseLike<Recommendation[]>,
): Promise<Recommendation[]> {
  if (!demote) return await write;
  const [, saved] = await ctx.db.batch([demote, write]);
  return saved;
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

/** A rating from a form, null when empty; records `invalid` in `errors`. */
function ratingFrom(value: RatingInput, errors: FieldErrors): Rating | null {
  const text = String(value ?? "").trim();
  if (text === "") return null;
  const rating = Number(text);
  if (isRating(rating)) return rating;
  errors.rating = "invalid";
  return null;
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
