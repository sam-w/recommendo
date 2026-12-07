import sadClown from "#lib/assets/sad-clown.svg";
import type { Recommendation } from "#lib/server/recommendations.ts";
import type { ShowDetails } from "#lib/server/shows/details.ts";
import type { Availability } from "#lib/server/watch/availability.ts";

export type Sort = "added" | "released";
export type Grouping = "none" | "service" | "genre" | "status";
export type View = { sort: Sort; group: Grouping };

export const SORTS: { value: Sort; label: string }[] = [
  { value: "added", label: "Recently added" },
  { value: "released", label: "Release date" },
];

export const GROUPINGS: { value: Grouping; label: string }[] = [
  { value: "none", label: "None" },
  { value: "service", label: "Service" },
  { value: "genre", label: "Genre" },
  { value: "status", label: "Status" },
];

const DEFAULT_VIEW: View = { sort: "added", group: "service" };

type Item = Pick<Recommendation, "tmdbId" | "firstAirDate">;

/** `icon` is a logo for the group, e.g. its service's. */
export type ItemGroup<T> = { key: string; label: string; icon: string | null; items: T[] };

export type ShowData = {
  availability: Record<number, Availability | null>;
  details: Record<number, ShowDetails | null>;
};

/** The view chosen in the URL (`?sort=released&group=genre`); unknown values mean the default. */
export function parseView(params: { get(name: string): string | null }): View {
  const sort = SORTS.find((option) => option.value === params.get("sort"));
  const group = GROUPINGS.find((option) => option.value === params.get("group"));
  return { sort: sort?.value ?? DEFAULT_VIEW.sort, group: group?.value ?? DEFAULT_VIEW.group };
}

/** A link to `url` with `change` applied, keeping its other parameters and leaving out defaults. */
export function viewHref(url: Pick<URL, "pathname" | "search">, change: Partial<View>): string {
  const params = new URLSearchParams(url.search);
  const view = { ...parseView(params), ...change };
  for (const key of ["sort", "group"] as const) {
    if (view[key] === DEFAULT_VIEW[key]) params.delete(key);
    else params.set(key, view[key]);
  }
  const query = params.toString();
  return query ? `?${query}` : url.pathname;
}

/**
 * `added` keeps the given order, which is newest first. `released` puts the latest first air
 * date first, shows without one last, and keeps the given order for ties.
 */
export function sortItems<T extends Item>(items: T[], sort: Sort): T[] {
  if (sort === "added") return items;
  // ISO dates compare correctly as strings.
  return items.toSorted((a, b) => (b.firstAirDate ?? "").localeCompare(a.firstAirDate ?? ""));
}

/**
 * Splits items into groups, keeping their order within each. A show on several services or in
 * several genres appears in each of those groups. Groups for missing data come last.
 */
export function groupItems<T extends Item>(
  items: T[],
  grouping: Exclude<Grouping, "none">,
  data: ShowData,
): ItemGroup<T>[] {
  const groups = new Map<string, ItemGroup<T>>();
  for (const item of items) {
    const keys = new Map(groupsFor(item, grouping, data).map((group) => [group.key, group]));
    for (const { key, label, icon } of keys.values()) {
      const group = groups.get(key) ?? { key, label, icon: icon ?? null, items: [] };
      group.items.push(item);
      groups.set(key, group);
    }
  }
  return [...groups.values()].toSorted(
    (a, b) => rank(a.key) - rank(b.key) || a.label.localeCompare(b.label),
  );
}

type GroupKey = { key: string; label: string; icon?: string | null };

const NOT_STREAMING: GroupKey = {
  key: "not-streaming",
  label: "Not streaming in Australia",
  icon: sadClown,
};
const ONGOING: GroupKey = { key: "status:ongoing", label: "Ongoing" };
const ENDED: GroupKey = { key: "status:ended", label: "Ended" };
const CANCELLED: GroupKey = { key: "status:cancelled", label: "Cancelled", icon: sadClown };

const UNKNOWN: Record<Exclude<Grouping, "none">, GroupKey> = {
  service: { key: "unknown", label: "Where to watch unknown" },
  genre: { key: "unknown", label: "Genre unknown" },
  status: { key: "unknown", label: "Status unknown" },
};

// Status groups have a fixed order; the rest are alphabetical, before the groups for missing data.
const RANK: Record<string, number> = {
  [ONGOING.key]: 0,
  [ENDED.key]: 1,
  [CANCELLED.key]: 2,
  [NOT_STREAMING.key]: 3,
  unknown: 4,
};

function rank(key: string): number {
  return RANK[key] ?? -1;
}

function groupsFor(item: Item, grouping: Exclude<Grouping, "none">, data: ShowData): GroupKey[] {
  const unknown = [UNKNOWN[grouping]];
  if (item.tmdbId === null) return unknown;

  if (grouping === "service") {
    const where = data.availability[item.tmdbId];
    if (!where) return unknown;
    const options = [...where.free, ...where.subscription];
    if (options.length === 0) return [NOT_STREAMING];
    return options.map((option) => ({
      key: `service:${option.serviceId}`,
      label: option.name,
      icon: option.logoUrl,
    }));
  }

  const details = data.details[item.tmdbId];
  if (grouping === "genre") {
    if (!details || details.genres.length === 0) return unknown;
    return details.genres.map((genre) => ({ key: `genre:${genre}`, label: genre }));
  }
  const status = statusGroup(details?.status ?? null);
  return status ? [status] : unknown;
}

/** TMDB's status values: https://developer.themoviedb.org/reference/tv-series-details */
function statusGroup(status: string | null): GroupKey | undefined {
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
