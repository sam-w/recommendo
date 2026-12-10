/** What a list item can be, named as TMDB's `media_type` names them. */
export const CONTENT_KINDS = ["tv", "movie"] as const;

export type ContentKind = (typeof CONTENT_KINDS)[number];

export const DEFAULT_KIND: ContentKind = "tv";

/** One title on TMDB. */
export type ContentRef = { kind: ContentKind; tmdbId: number };

export function isContentKind(value: unknown): value is ContentKind {
  return CONTENT_KINDS.some((kind) => kind === value);
}

/** The TMDB titles among `items`, leaving out those without a TMDB id. */
export function contentRefs(items: { kind: ContentKind; tmdbId: number | null }[]): ContentRef[] {
  return items.flatMap(({ kind, tmdbId }) => (tmdbId === null ? [] : [{ kind, tmdbId }]));
}

/**
 * The key for data about one TMDB title, e.g. "movie:550". TMDB ids are only unique within a kind,
 * so a movie and a TV series can share one.
 */
export function contentKey(kind: ContentKind, tmdbId: number): string {
  return `${kind}:${tmdbId}`;
}

/** The key for an item's data about its title, or null without a TMDB match. */
export function itemContentKey(item: { kind: ContentKind; tmdbId: number | null }): string | null {
  return item.tmdbId === null ? null : contentKey(item.kind, item.tmdbId);
}

/** The title's page on TMDB's website. */
export function tmdbPageUrl(kind: ContentKind, tmdbId: number): string {
  return `https://www.themoviedb.org/${kind}/${tmdbId}`;
}
