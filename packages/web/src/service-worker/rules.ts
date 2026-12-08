// Which requests the service worker keeps for offline reading. Plain functions, so they can be
// unit-tested outside a worker.

/** The signed-in user's own lists: the only pages readable offline. */
export const OWN_LISTS = ["/me", "/me/recommended"] as const;
export type OwnList = (typeof OWN_LISTS)[number];

export type OwnListRequest = {
  list: OwnList;
  /** The page's HTML, or the `__data.json` SvelteKit fetches when navigating in the app. */
  kind: "page" | "data";
  /** Whether a successful response should replace the cached one. */
  store: boolean;
};

const DATA_SUFFIX = "/__data.json";

/** The own list a request is for, or null. The query doesn't change which list it is. */
export function ownListRequest(url: URL): OwnListRequest | null {
  const kind = url.pathname.endsWith(DATA_SUFFIX) ? "data" : "page";
  const path = kind === "data" ? url.pathname.slice(0, -DATA_SUFFIX.length) : url.pathname;
  const list = OWN_LISTS.find((own) => own === path);
  if (!list) return null;
  // `?edit=` opens an item's edit form, which shouldn't be what opens offline. Pages are only kept
  // without a query, because their HTML is rendered for it (sort and grouping); the data isn't.
  const store = kind === "data" ? !url.searchParams.has("edit") : url.search === "";
  return { list, kind, store };
}

/** Where a list's page or data is kept in the cache, whatever query it was requested with. */
export function cacheKey(list: OwnList, kind: OwnListRequest["kind"]): string {
  return kind === "data" ? `${list}${DATA_SUFFIX}` : list;
}

/** The other own list, kept fresh alongside it so both open offline after visiting either. */
export function otherList(list: OwnList): OwnList {
  return list === "/me" ? "/me/recommended" : "/me";
}

/**
 * The `type` of a `__data.json` body: "data" for a list, "redirect" when signed out (sent with
 * status 200), "error" otherwise. Streamed bodies carry it on their first line.
 */
export function dataType(body: string): string | null {
  try {
    const first: unknown = JSON.parse(body.split("\n", 1)[0] ?? "");
    return first && typeof first === "object" && "type" in first && typeof first.type === "string"
      ? first.type
      : null;
  } catch {
    return null;
  }
}

/** `$app/manifest` paths are relative to the site root, which recommendo serves from `/`. */
export function rootPath(path: string): string {
  return path.startsWith("/") ? path : `/${path}`;
}
