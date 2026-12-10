import { DEFAULT_KIND, isContentKind, type ContentKind } from "../content";
import { isRating, type Rating } from "../rating";
import { parseHttpUrl } from "./parse";
import { primarySourceFor } from "./tmdb/sources";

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

/** A recommendation's fields, checked and normalised, ready to save. */
export type ValidInput = {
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

const MAX_LENGTH = {
  title: 200,
  note: 2000,
  url: 2048,
  description: 4000,
  imageUrl: 2048,
} as const;

type TextField = keyof typeof MAX_LENGTH;

// Each field's check records any error in `errors` and returns a value of the field's type, so
// the result types without checking each field again.
export function validateRecommendation(
  input: RecommendationInput,
): { ok: true; value: ValidInput } | { ok: false; errors: FieldErrors } {
  const errors: FieldErrors = {};

  const kindText = input.kind?.trim() || DEFAULT_KIND;
  const kind = isContentKind(kindText) ? kindText : DEFAULT_KIND;
  if (!isContentKind(kindText)) errors.kind = "invalid";

  const title = optionalText(input, "title", errors) ?? "";
  if (!title) errors.title = "required";

  const value: ValidInput = {
    title,
    note: optionalText(input, "note", errors),
    url: httpUrl(input, "url", errors),
    service: null,
    description: optionalText(input, "description", errors),
    imageUrl: httpUrl(input, "imageUrl", errors),
    kind,
    tmdbId: positiveInteger(input.tmdbId, errors),
    releaseDate: isoDate(input.releaseDate, errors),
  };
  if (hasErrors(errors)) return { ok: false, errors };
  // Derived from the link rather than taken from the form.
  value.service = value.url ? (primarySourceFor(new URL(value.url))?.id ?? null) : null;
  return { ok: true, value };
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}

/** Trimmed text, null when empty; records `too_long` in `errors`. */
export function optionalText(
  input: Pick<RecommendationInput, TextField>,
  field: TextField,
  errors: FieldErrors,
): string | null {
  const value = input[field]?.trim() || null;
  if (value && value.length > MAX_LENGTH[field]) errors[field] = "too_long";
  return value;
}

/** A rating from a form, null when empty; records `invalid` in `errors`. */
export function ratingFrom(value: RatingInput, errors: FieldErrors): Rating | null {
  const text = String(value ?? "").trim();
  if (text === "") return null;
  const rating = Number(text);
  if (isRating(rating)) return rating;
  errors.rating = "invalid";
  return null;
}

/** A normalised http(s) URL, null when empty; records `invalid` or `too_long` in `errors`. */
function httpUrl(
  input: RecommendationInput,
  field: "url" | "imageUrl",
  errors: FieldErrors,
): string | null {
  const text = input[field]?.trim();
  if (!text) return null;
  const href = parseHttpUrl(text)?.href;
  if (!href) errors[field] = "invalid";
  else if (href.length > MAX_LENGTH[field]) errors[field] = "too_long";
  return href ?? null;
}

function positiveInteger(value: RecommendationInput["tmdbId"], errors: FieldErrors): number | null {
  const text = String(value ?? "").trim();
  if (text === "") return null;
  if (/^[1-9]\d{0,9}$/.test(text)) return Number(text);
  errors.tmdbId = "invalid";
  return null;
}

/** A real calendar date written as YYYY-MM-DD, null when empty; records `invalid` in `errors`. */
function isoDate(value: string | null | undefined, errors: FieldErrors): string | null {
  const text = value?.trim();
  if (!text) return null;
  const date = new Date(`${text}T00:00:00Z`);
  const valid =
    /^\d{4}-\d{2}-\d{2}$/.test(text) &&
    !Number.isNaN(date.getTime()) &&
    date.toISOString().startsWith(text);
  if (!valid) errors.releaseDate = "invalid";
  return text;
}
