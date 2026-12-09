import type { BatchItem } from "drizzle-orm/batch";
import { and, eq } from "drizzle-orm";
import { DEFAULT_KIND, type ContentKind } from "../content";
import { GOD_TIER, GOD_TIER_LIMIT, isRating, type Rating } from "../rating";
import type { DataContext } from "./context";
import { recommendation } from "./db/schema";
import {
  listRecommendations,
  validateRecommendation,
  type RecommendationInput,
} from "./recommendations";

/** Identifies an export file and its shape; bump `version` if the shape changes. */
const FORMAT = "recommendo-lists";
const VERSION = 3;
/**
 * Version 1 files have no `kind` (everything is TV) and call `releaseDate` `firstAirDate`.
 * Versions 1 and 2 have no `rating`.
 */
const READABLE_VERSIONS: unknown[] = [1, 2, VERSION];
const MAX_ITEMS = 5000;

/** One show as exported. Dates are ISO 8601; `consumedAt` null means it's on To consume. */
export type ExportedItem = {
  title: string;
  note: string | null;
  url: string | null;
  description: string | null;
  imageUrl: string | null;
  kind: ContentKind;
  tmdbId: number | null;
  releaseDate: string | null;
  consumedAt: string | null;
  /** Only on Recommended. */
  rating: Rating | null;
  createdAt: string;
};

export type ListExport = {
  format: typeof FORMAT;
  version: typeof VERSION;
  exportedAt: string;
  items: ExportedItem[];
};

export type ImportResult =
  | { ok: true; added: number; updated: number }
  | { ok: false; reason: "unreadable" | "too_many" }
  | { ok: false; reason: "invalid_item" | "duplicate_item"; index: number; title: string | null }
  | { ok: false; reason: "too_many_god_tier"; kind: ContentKind };

/** Both of the user's lists, without ids, so the file can be imported into another environment. */
export async function exportLists(ctx: DataContext, userId: string): Promise<ListExport> {
  const items = await listRecommendations(ctx, userId);
  return {
    format: FORMAT,
    version: VERSION,
    exportedAt: ctx.now().toISOString(),
    items: items.map((item) => ({
      title: item.title,
      note: item.note,
      url: item.url,
      description: item.description,
      imageUrl: item.imageUrl,
      kind: item.kind,
      tmdbId: item.tmdbId,
      releaseDate: item.releaseDate,
      consumedAt: item.consumedAt?.toISOString() ?? null,
      rating: item.rating,
      createdAt: item.createdAt.toISOString(),
    })),
  };
}

/**
 * Merges an export into the user's lists. A show already on them (same kind and TMDB id, or same
 * title when neither has one) takes the file's version; the rest are added; nothing is deleted. The
 * whole file is checked before anything is written, including that the merged lists keep within
 * the God-tier limit, and written in one batch.
 */
export async function importLists(
  ctx: DataContext,
  userId: string,
  json: string,
): Promise<ImportResult> {
  const file = parseJson(json);
  if (!isRecord(file) || file.format !== FORMAT || !READABLE_VERSIONS.includes(file.version)) {
    return { ok: false, reason: "unreadable" };
  }
  if (!Array.isArray(file.items)) return { ok: false, reason: "unreadable" };
  if (file.items.length > MAX_ITEMS) return { ok: false, reason: "too_many" };

  const existing = await ctx.db
    .select({
      id: recommendation.id,
      kind: recommendation.kind,
      tmdbId: recommendation.tmdbId,
      title: recommendation.title,
      rating: recommendation.rating,
    })
    .from(recommendation)
    .where(eq(recommendation.userId, userId));
  const existingIds = new Map(existing.map((row) => [matchKey(row), row.id]));

  const now = ctx.now();
  const seen = new Set<string>();
  const godTier = new Map<ContentKind, number>();
  const countGodTier = (item: { kind: ContentKind; rating: Rating | null }) => {
    if (item.rating === GOD_TIER) godTier.set(item.kind, (godTier.get(item.kind) ?? 0) + 1);
  };
  const writes: BatchItem<"sqlite">[] = [];
  let added = 0;

  for (const [index, raw] of file.items.entries()) {
    const item = parseItem(raw, file.version === 1);
    if (!item) {
      const title = isRecord(raw) && typeof raw.title === "string" ? raw.title : null;
      return { ok: false, reason: "invalid_item", index, title };
    }
    const key = matchKey(item.value);
    if (seen.has(key)) {
      return { ok: false, reason: "duplicate_item", index, title: item.value.title };
    }
    seen.add(key);
    countGodTier({ kind: item.value.kind, rating: item.rating });

    const values = {
      ...item.value,
      consumedAt: item.consumedAt,
      rating: item.rating,
      createdAt: item.createdAt ?? now,
    };
    const id = existingIds.get(key);
    if (id) {
      writes.push(
        ctx.db
          .update(recommendation)
          .set({ ...values, updatedAt: now })
          .where(and(eq(recommendation.id, id), eq(recommendation.userId, userId))),
      );
    } else {
      writes.push(
        ctx.db
          .insert(recommendation)
          .values({ ...values, id: ctx.newId(), userId, updatedAt: now }),
      );
      added++;
    }
  }

  for (const row of existing) if (!seen.has(matchKey(row))) countGodTier(row);
  for (const [kind, count] of godTier) {
    if (count > GOD_TIER_LIMIT) return { ok: false, reason: "too_many_god_tier", kind };
  }

  const [first, ...rest] = writes;
  if (first) await ctx.db.batch([first, ...rest]);
  return { ok: true, added, updated: writes.length - added };
}

type ParsedItem = {
  value: Exclude<ReturnType<typeof validateRecommendation>, { ok: false }>["value"];
  consumedAt: Date | null;
  rating: Rating | null;
  createdAt: Date | null;
};

/** The item validated as if typed into the add form, or undefined if anything is wrong. */
function parseItem(raw: unknown, version1: boolean): ParsedItem | undefined {
  if (!isRecord(raw)) return undefined;
  const textFields = ["title", "note", "url", "description", "imageUrl", "kind"] as const;
  const input: RecommendationInput = {};
  for (const field of textFields) {
    const value = raw[field];
    if (!isOptionalText(value)) return undefined;
    input[field] = value;
  }
  const releaseDate = version1 ? raw.firstAirDate : raw.releaseDate;
  if (!isOptionalText(releaseDate)) return undefined;
  input.releaseDate = releaseDate;
  if (version1) input.kind = DEFAULT_KIND;

  const tmdbId = raw.tmdbId;
  if (tmdbId !== undefined && tmdbId !== null && typeof tmdbId !== "number") return undefined;
  input.tmdbId = tmdbId === undefined || tmdbId === null ? null : String(tmdbId);

  const rating = raw.rating ?? null;
  if (rating !== null && !isRating(rating)) return undefined;

  const valid = validateRecommendation(input);
  const consumedAt = date(raw.consumedAt);
  const createdAt = date(raw.createdAt);
  if (!valid.ok || consumedAt === INVALID || createdAt === INVALID) return undefined;
  // Content on To consume can't be rated.
  return { value: valid.value, consumedAt, rating: consumedAt ? rating : null, createdAt };
}

/** How an imported show is matched to one already on the user's lists. */
function matchKey(item: { kind: ContentKind; tmdbId: number | null; title: string }): string {
  return item.tmdbId === null ? `title:${item.title}` : `tmdb:${item.kind}:${item.tmdbId}`;
}

function isOptionalText(value: unknown): value is string | null | undefined {
  return value === undefined || value === null || typeof value === "string";
}

const INVALID = Symbol("invalid");

function date(value: unknown): Date | null | typeof INVALID {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") return INVALID;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? INVALID : parsed;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
