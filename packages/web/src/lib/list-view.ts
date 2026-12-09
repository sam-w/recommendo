import sadClown from "#lib/assets/sad-clown.svg";
import { CONTENT_KINDS, DEFAULT_KIND, contentKey, type ContentKind } from "#lib/content.ts";
import type { Recommendation } from "#lib/server/recommendations.ts";
import type { ShowDetails } from "#lib/server/shows/details.ts";
import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";

export type Sort = "added" | "released";
export type Grouping = "none" | "service" | "genre" | "status";
export type View = { kind: ContentKind; sort: Sort; group: Grouping };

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

/** The groupings that make sense for `kind`: movies have no Ongoing or Ended. */
export function groupingsFor(kind: ContentKind): { value: Grouping; label: string }[] {
  return kind === "movie" ? GROUPINGS.filter((option) => option.value !== "status") : GROUPINGS;
}

const DEFAULT_VIEW: View = { kind: DEFAULT_KIND, sort: "added", group: "service" };

type Item = Pick<Recommendation, "kind" | "tmdbId" | "releaseDate">;

/** `icon` is a logo for the group, e.g. its service's. */
export type ItemGroup<T> = { key: string; label: string; icon: string | null; items: T[] };

/** Data about each show, by `contentKey`. */
export type ShowData = {
  availability: Record<string, Availability | null>;
  details: Record<string, ShowDetails | null>;
};

/** The key for `item`'s data in `ShowData`, or null without a TMDB match. */
export function showKey(item: Pick<Recommendation, "kind" | "tmdbId">): string | null {
  return item.tmdbId === null ? null : contentKey(item.kind, item.tmdbId);
}

/** The signed-in user's list: To consume, or Recommended when `consumed`. */
export function myListPath(consumed: boolean): string {
  return consumed ? "/me/recommended" : "/me";
}

/** Someone's public list: Recommended when `consumed`, otherwise To consume. */
export function publicListPath(handle: string, consumed: boolean): string {
  return consumed ? `/@${handle}` : `/@${handle}/to-consume`;
}

/**
 * The view chosen in the URL (`?kind=movie&sort=released&group=genre`); unknown values, and
 * groupings that don't suit the kind, mean the default.
 */
export function parseView(params: { get(name: string): string | null }): View {
  const kind = CONTENT_KINDS.find((value) => value === params.get("kind"));
  const sort = SORTS.find((option) => option.value === params.get("sort"));
  const group = GROUPINGS.find((option) => option.value === params.get("group"));
  return suited({
    kind: kind ?? DEFAULT_VIEW.kind,
    sort: sort?.value ?? DEFAULT_VIEW.sort,
    group: group?.value ?? DEFAULT_VIEW.group,
  });
}

function suited(view: View): View {
  const fits = groupingsFor(view.kind).some((option) => option.value === view.group);
  return fits ? view : { ...view, group: DEFAULT_VIEW.group };
}

/**
 * A link to the list at `url`, keeping its kind, sort, grouping and open edit form (`?edit=<id>`)
 * except where `change` sets them; `edit: null` closes the form. Defaults and other parameters are
 * left out.
 */
export function listHref(
  url: Pick<URL, "pathname" | "search">,
  change: Partial<View> & { edit?: string | null } = {},
): string {
  const current = new URLSearchParams(url.search);
  const view = suited({ ...parseView(current), ...change });
  const edit = change.edit === undefined ? current.get("edit") : change.edit;
  const params = new URLSearchParams();
  for (const key of ["kind", "sort", "group"] as const) {
    if (view[key] !== DEFAULT_VIEW[key]) params.set(key, view[key]);
  }
  if (edit) params.set("edit", edit);
  return params.size > 0 ? `${url.pathname}?${params}` : url.pathname;
}

/**
 * `added` keeps the given order, which is newest first. `released` puts the latest release date
 * first, shows without one last, and keeps the given order for ties.
 */
export function sortItems<T extends Item>(items: T[], sort: Sort): T[] {
  if (sort === "added") return items;
  // ISO dates compare correctly as strings.
  return items.toSorted((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""));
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

/** Each show's availability without the services in `hidden`. */
export function withoutServices(
  availability: Record<string, Availability | null>,
  hidden: string[],
): Record<string, Availability | null> {
  if (hidden.length === 0) return availability;
  const keep = (option: WatchOption) => !hidden.includes(option.serviceId);
  return Object.fromEntries(
    Object.entries(availability).map(([key, where]) => [
      key,
      where && {
        ...where,
        free: where.free.filter(keep),
        subscription: where.subscription.filter(keep),
      },
    ]),
  );
}

/**
 * Splits items into those to show and those only streaming on `hidden` services. Shows not
 * streaming anywhere, or whose services aren't known, are shown. `services` names the hidden
 * services that hid something, in the order they were met.
 */
export function splitHidden<T extends Item>(
  items: T[],
  availability: Record<string, Availability | null>,
  hidden: string[],
): { visible: T[]; hidden: T[]; services: string[] } {
  const split = { visible: [] as T[], hidden: [] as T[], services: new Set<string>() };
  for (const item of items) {
    const key = showKey(item);
    const where = key === null ? null : availability[key];
    const options = where ? [...where.free, ...where.subscription] : [];
    if (options.length > 0 && options.every((option) => hidden.includes(option.serviceId))) {
      split.hidden.push(item);
      for (const option of options) split.services.add(option.name);
    } else {
      split.visible.push(item);
    }
  }
  return { ...split, services: [...split.services] };
}

const SERVICE_KEY_PREFIX = "service:";

/** The service a service group is for, or null for other groups. */
export function groupServiceId(key: string): string | null {
  return key.startsWith(SERVICE_KEY_PREFIX) ? key.slice(SERVICE_KEY_PREFIX.length) : null;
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
  const key = showKey(item);
  if (key === null) return unknown;

  if (grouping === "service") {
    const where = data.availability[key];
    if (!where) return unknown;
    const options = [...where.free, ...where.subscription];
    if (options.length === 0) return [NOT_STREAMING];
    return options.map((option) => ({
      key: `${SERVICE_KEY_PREFIX}${option.serviceId}`,
      label: option.name,
      icon: option.logoUrl,
    }));
  }

  const details = data.details[key];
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
