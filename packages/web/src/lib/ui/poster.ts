const TMDB_IMAGE = /^(https:\/\/image\.tmdb\.org\/t\/p\/)[^/]+(\/.+)$/;

/** Poster widths TMDB serves, each at `/t/p/w{width}/…`. Up to 3x the largest poster we show. */
const TMDB_POSTER_WIDTHS = [92, 154, 185, 342, 500];

/**
 * A `srcset` for a TMDB poster at every size TMDB serves, so the browser fetches the smallest that
 * fits. Undefined for images from elsewhere, which come in one size only.
 */
export function posterSrcset(url: string): string | undefined {
  const match = TMDB_IMAGE.exec(url);
  if (!match) return undefined;
  const [, base, path] = match;
  return TMDB_POSTER_WIDTHS.map((width) => `${base}w${width}${path} ${width}w`).join(", ");
}
