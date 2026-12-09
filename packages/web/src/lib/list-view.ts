import sadClown from "#lib/assets/sad-clown.svg";
import { CONTENT_KINDS, DEFAULT_KIND, contentKey, type ContentKind } from "#lib/content.ts";
import { assignToLargest, genreCandidates, type Candidate, type Group } from "#lib/grouping.ts";
import { RATING_NAMES, RATINGS, isRating, type Rating } from "#lib/rating.ts";
import type { Recommendation } from "#lib/server/recommendations.ts";
import type { ShowDetails } from "#lib/server/shows/details.ts";
import type { Availability, WatchOption } from "#lib/server/watch/availability.ts";

export type Sort = "added" | "released";
export type Grouping = "none" | "service" | "genre" | "status" | "rating";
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
  { value: "rating", label: "Rating" },
];

/**
 * The groupings that make sense for `kind` on Recommended (`recommended`) or To consume: movies
 * have no Ongoing or Ended, and only Recommended has ratings.
 */
export function groupingsFor(
  kind: ContentKind,
  recommended: boolean,
): { value: Grouping; label: string }[] {
  return GROUPINGS.filter(
    (option) =>
      !(kind === "movie" && option.value === "status") &&
      !(!recommended && option.value === "rating"),
  );
}

const DEFAULT_VIEW: View = { kind: DEFAULT_KIND, sort: "added", group: "service" };

type Item = Pick<Recommendation, "kind" | "tmdbId" | "releaseDate" | "rating">;

export type ItemGroup<T> = Group<T>;

/** Data about each show, by `contentKey`. */
export type ShowData = {
  availability: Record<string, Availability | null>;
  details: Record<string, ShowDetails | null>;
};

/** The key for `item`'s data in `ShowData`, or null without a TMDB match. */
export function showKey(item: Pick<Recommendation, "kind" | "tmdbId">): string | null {
  return item.tmdbId === null ? null : contentKey(item.kind, item.tmdbId);
}

/** Whether TMDB tags the content as Comedy, which earns its card a comedy mask. */
export function isComedy(details: ShowDetails | null | undefined): boolean {
  return details?.genres.includes("Comedy") ?? false;
}

/** The signed-in user's list: To consume, or Recommended when `consumed`. */
export function myListPath(consumed: boolean): string {
  return consumed ? "/me/recommended" : "/me";
}

/** Someone's public list: Recommended when `consumed`, otherwise To consume. */
export function publicListPath(handle: string, consumed: boolean): string {
  return consumed ? `/@${handle}` : `/@${handle}/to-consume`;
}

/** Whether the list at `pathname` is a Recommended list, the user's own or someone's public one. */
export function isRecommendedPath(pathname: string): boolean {
  return (
    pathname === myListPath(true) ||
    (pathname.startsWith("/@") && !pathname.endsWith("/to-consume"))
  );
}

/**
 * The view chosen in the list's URL (`?kind=movie&sort=released&group=genre`); unknown values, and
 * groupings that don't suit the kind or list, mean the default.
 */
export function parseView(url: Pick<URL, "pathname" | "search">): View {
  const params = new URLSearchParams(url.search);
  const kind = CONTENT_KINDS.find((value) => value === params.get("kind"));
  const sort = SORTS.find((option) => option.value === params.get("sort"));
  const group = GROUPINGS.find((option) => option.value === params.get("group"));
  return suited(url.pathname, {
    kind: kind ?? DEFAULT_VIEW.kind,
    sort: sort?.value ?? DEFAULT_VIEW.sort,
    group: group?.value ?? DEFAULT_VIEW.group,
  });
}

function suited(pathname: string, view: View): View {
  const fits = groupingsFor(view.kind, isRecommendedPath(pathname)).some(
    (option) => option.value === view.group,
  );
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
  const view = suited(url.pathname, { ...parseView(url), ...change });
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
 * Splits items into groups, keeping their order within each. A show that could go in several
 * service or genre groups goes in just one (see `assignToLargest`). Groups for missing data come
 * last.
 */
export function groupItems<T extends Item>(
  items: T[],
  grouping: Exclude<Grouping, "none">,
  data: ShowData,
): ItemGroup<T>[] {
  const entries = items.map((item) => ({ item, candidates: candidatesFor(item, grouping, data) }));
  return assignToLargest(entries).toSorted(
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

const NOT_STREAMING: Candidate = {
  key: "not-streaming",
  label: "Not streaming in Australia",
  icon: sadClown,
};
const ONGOING: Candidate = { key: "status:ongoing", label: "Ongoing" };
const ENDED: Candidate = { key: "status:ended", label: "Ended" };
const CANCELLED: Candidate = { key: "status:cancelled", label: "Cancelled", icon: sadClown };

const RATING_KEY_PREFIX = "rating:";

/** The tier a rating group is for, or null for other groups, including Unrated. */
export function groupRating(key: string): Rating | null {
  if (!key.startsWith(RATING_KEY_PREFIX)) return null;
  const rating = Number(key.slice(RATING_KEY_PREFIX.length));
  return isRating(rating) ? rating : null;
}

const ratingGroup = (rating: Rating): Candidate => ({
  key: `${RATING_KEY_PREFIX}${rating}`,
  label: RATING_NAMES[rating],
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
  data: ShowData,
): Candidate[] {
  if (grouping === "rating") return [item.rating === null ? UNRATED : ratingGroup(item.rating)];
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
