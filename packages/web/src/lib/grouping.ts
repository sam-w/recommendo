/**
 * How a list is split into groups so each item is in at most one: an item that could go in several
 * groups goes in the one most items could go in.
 */

import type { Rating } from "./rating";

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
 * Genres so broad that most shows have one. A show is grouped by one only when it has no other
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

/** The genres a show could be grouped by: its genres that aren't basic, or all of them if none. */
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
