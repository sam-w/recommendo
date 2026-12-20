// Which list is shown and how: its path, and the kind, sort and grouping chosen in its URL.
import { CONTENT_KINDS, DEFAULT_KIND, type ContentKind } from "#lib/content.ts";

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

/** The list's name: Recommended when `consumed`, otherwise To consume. */
export function listName(consumed: boolean): string {
  return consumed ? "Recommended" : "To consume";
}

/** The list's name where there's little room, e.g. beside its sign on a phone. */
export function shortListName(consumed: boolean): string {
  return consumed ? "Recs" : "Want";
}

/** What a list says when it has none of the chosen kind. */
export function emptyText(consumed: boolean): string {
  return consumed ? "No recommendations yet." : "Nothing to consume yet.";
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
 * first, items without one last, and keeps the given order for ties.
 */
export function sortItems<T extends { releaseDate: string | null }>(items: T[], sort: Sort): T[] {
  if (sort === "added") return items;
  // ISO dates compare correctly as strings.
  return items.toSorted((a, b) => (b.releaseDate ?? "").localeCompare(a.releaseDate ?? ""));
}
