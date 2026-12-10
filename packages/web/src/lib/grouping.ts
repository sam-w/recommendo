/**
 * How a list is split into groups so each item is in at most one: an item that could go in several
 * groups goes in the one most items could go in.
 */

import sadClown from "./assets/sad-clown.svg";
import { itemContentKey, type ContentKind } from "./content";
import type { Grouping } from "./list-view";
import { RATING_NAMES, RATINGS, type Rating } from "./rating";
import type { ContentDetails } from "./server/content/details";
import type { Availability } from "./server/watch/availability";
import { streamingOptions } from "./streaming";

/**
 * A group an item could go in. `icon` is a logo for the group, e.g. its service's. Service and
 * rating groups name their service or tier.
 */
export type Candidate = {
  key: string;
  label: string;
  icon?: string | null;
  serviceId?: string;
  rating?: Rating;
};

export type Group<T> = Omit<Candidate, "icon"> & { icon: string | null; items: T[] };

/**
 * Genres so broad that most titles have one. A title is grouped by one only when it has no other
 * genres. Movies split TV's Action & Adventure in two.
 */
export const BASIC_GENRES: ReadonlySet<string> = new Set([
  "Drama",
  "Comedy",
  "Animation",
  "Reality",
  "Action & Adventure",
  "Action",
  "Adventure",
]);

/** Whether TMDB tags the content as Comedy, which earns its card a comedy mask. */
export function isComedy(details: ContentDetails | null | undefined): boolean {
  return details?.genres.includes("Comedy") ?? false;
}

/** The genres a title could be grouped by: its genres that aren't basic, or all of them if none. */
export function genreCandidates(genres: string[]): string[] {
  const specific = genres.filter((genre) => !BASIC_GENRES.has(genre));
  return specific.length > 0 ? specific : genres;
}

/**
 * Puts each entry's item in the candidate group the most entries have as a candidate, breaking ties
 * by label. Entries without candidates are left out. Groups are in the order first met, items in
 * the given order.
 */
export function assignToLargest<T>(entries: { item: T; candidates: Candidate[] }[]): Group<T>[] {
  const counts = new Map<string, number>();
  for (const { candidates } of entries) {
    for (const key of new Set(candidates.map((candidate) => candidate.key))) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  const groups = new Map<string, Group<T>>();
  for (const { item, candidates } of entries) {
    const chosen = candidates.reduce<Candidate | undefined>(
      (best, candidate) =>
        best === undefined || compare(candidate, best, counts) < 0 ? candidate : best,
      undefined,
    );
    if (!chosen) continue;
    const group = groups.get(chosen.key) ?? { ...chosen, icon: chosen.icon ?? null, items: [] };
    group.items.push(item);
    groups.set(chosen.key, group);
  }
  return [...groups.values()];
}

/** Negative when `a` should be chosen over `b`: more entries, then earlier label. */
function compare(a: Candidate, b: Candidate, counts: Map<string, number>): number {
  return (counts.get(b.key) ?? 0) - (counts.get(a.key) ?? 0) || a.label.localeCompare(b.label);
}

/** Data about each title, by `contentKey`. */
export type ContentData = {
  availability: Record<string, Availability | null>;
  details: Record<string, ContentDetails | null>;
};

type Item = { kind: ContentKind; tmdbId: number | null; rating: Rating | null };

/**
 * Splits items into groups, keeping their order within each. A title that could go in several
 * service or genre groups goes in just one (see `assignToLargest`). Groups for missing data come
 * last.
 */
export function groupItems<T extends Item>(
  items: T[],
  grouping: Exclude<Grouping, "none">,
  data: ContentData,
): Group<T>[] {
  const entries = items.map((item) => ({ item, candidates: candidatesFor(item, grouping, data) }));
  return assignToLargest(entries).toSorted(
    (a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label),
  );
}

const NOT_STREAMING: Candidate = {
  key: "not-streaming",
  label: "Not streaming in Australia",
  icon: sadClown,
};
const ONGOING: Candidate = { key: "status:ongoing", label: "Ongoing" };
const ENDED: Candidate = { key: "status:ended", label: "Ended" };
const CANCELLED: Candidate = { key: "status:cancelled", label: "Cancelled", icon: sadClown };

const ratingGroup = (rating: Rating): Candidate => ({
  key: `rating:${rating}`,
  label: RATING_NAMES[rating],
  rating,
});
const UNRATED: Candidate = { key: "unrated", label: "Unrated" };

const UNKNOWN: Record<Exclude<Grouping, "none" | "rating">, Candidate> = {
  service: { key: "unknown", label: "Where to watch unknown" },
  genre: { key: "unknown", label: "Genre unknown" },
  status: { key: "unknown", label: "Status unknown" },
};

// Status and rating groups have a fixed order; the rest are alphabetical, before the groups for
// missing data. Ranks only need to differ within one grouping.
const RANK: Record<string, number> = {
  ...Object.fromEntries(RATINGS.map((rating, index) => [ratingGroup(rating).key, index])),
  [UNRATED.key]: RATINGS.length,
  [ONGOING.key]: 0,
  [ENDED.key]: 1,
  [CANCELLED.key]: 2,
  [NOT_STREAMING.key]: 3,
  unknown: 4,
};

function rank(key: string): number {
  return RANK[key] ?? -1;
}

function candidatesFor(
  item: Item,
  grouping: Exclude<Grouping, "none">,
  data: ContentData,
): Candidate[] {
  if (grouping === "rating") return [item.rating === null ? UNRATED : ratingGroup(item.rating)];
  const unknown = [UNKNOWN[grouping]];
  const key = itemContentKey(item);
  if (key === null) return unknown;

  if (grouping === "service") {
    const where = data.availability[key];
    if (!where) return unknown;
    const options = streamingOptions(where);
    if (options.length === 0) return [NOT_STREAMING];
    return options.map((option) => ({
      key: `service:${option.serviceId}`,
      label: option.name,
      icon: option.logoUrl,
      serviceId: option.serviceId,
    }));
  }

  const details = data.details[key];
  if (grouping === "genre") {
    if (!details || details.genres.length === 0) return unknown;
    return genreCandidates(details.genres).map((genre) => ({
      key: `genre:${genre}`,
      label: genre,
    }));
  }
  const status = statusGroup(details?.status ?? null);
  return status ? [status] : unknown;
}

/** TMDB's status values: https://developer.themoviedb.org/reference/tv-series-details */
function statusGroup(status: string | null): Candidate | undefined {
  switch (status) {
    case "Returning Series":
    case "In Production":
    case "Planned":
    case "Pilot":
      return ONGOING;
    case "Ended":
      return ENDED;
    case "Canceled":
      return CANCELLED;
    default:
      return undefined;
  }
}
