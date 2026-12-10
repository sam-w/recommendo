import { and, asc, desc, eq, isNotNull, isNull, type SQL } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import type { ContentKind } from "../content";
import { CLOSE_TO_PERFECTION, GOD_TIER, GOD_TIER_LIMIT, type Rating } from "../rating";
import type { DataContext } from "./context";
import { profile, recommendation, user } from "./db/schema";
import { isUniqueViolation } from "./errors";
import { normalizeHandle } from "./profiles";
import {
  hasErrors,
  optionalText,
  ratingFrom,
  validateRecommendation,
  type FieldErrors,
  type RatingInput,
  type RecommendationInput,
} from "./recommendation-input";

export type Recommendation = Omit<typeof recommendation.$inferSelect, "userId">;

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

export type SaveFailure = Extract<SaveResult, { ok: false }>;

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
  if (!valid.ok || hasErrors(errors)) return { ok: false, reason: "invalid", errors };

  const existing = await findSameContent(ctx, userId, valid.value);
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
  if (hasErrors(errors)) return { ok: false, reason: "invalid", errors };

  const [saved] = await ctx.db
    .update(recommendation)
    .set({ note, description, updatedAt: ctx.now() })
    .where(owned(userId, id))
    .returning(columns);
  return savedOrNotFound(saved);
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
  if (hasErrors(errors)) return { ok: false, reason: "invalid", errors };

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
      .where(owned(userId, id))
      .returning(columns),
  );
  return savedOrNotFound(saved);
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
  if (hasErrors(errors)) return { ok: false, reason: "invalid", errors };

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
      .where(and(owned(userId, id), isNotNull(recommendation.consumedAt)))
      .returning(columns),
  );
  return savedOrNotFound(saved);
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
    .where(owned(userId, id))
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

type ContentMatch = { kind: ContentKind; tmdbId: number | null };
type SameContent = { id: string; consumed: boolean; kind: ContentKind };

/** The user's existing item for this TMDB title, if any, and which list it's on. */
async function findSameContent(
  ctx: DataContext,
  userId: string,
  { kind, tmdbId }: ContentMatch,
): Promise<SameContent | undefined> {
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

function duplicate(existing: SameContent): SaveResult {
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
    .where(owned(userId, id));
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
    .where(owned(userId, demoteId ?? ""));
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

/** Another request saved the same title between the duplicate check and this write. */
async function duplicateAfterRace(
  ctx: DataContext,
  userId: string,
  match: ContentMatch,
  error: unknown,
): Promise<SaveResult> {
  const existing = isSameContentViolation(error)
    ? await findSameContent(ctx, userId, match)
    : undefined;
  if (!existing) throw error;
  return duplicate(existing);
}

function isSameContentViolation(error: unknown): boolean {
  return isUniqueViolation(
    error,
    "recommendation.user_id, recommendation.kind, recommendation.tmdb_id",
  );
}

/** The item `id`, if `userId` owns it. */
function owned(userId: string, id: string): SQL | undefined {
  return and(eq(recommendation.id, id), eq(recommendation.userId, userId));
}

function savedOrNotFound(saved: Recommendation | undefined): SaveResult {
  return saved ? { ok: true, recommendation: saved } : { ok: false, reason: "not_found" };
}
