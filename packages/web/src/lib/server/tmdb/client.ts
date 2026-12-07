export type TmdbShow = {
  tmdbId: number;
  name: string;
  originalName: string;
  overview: string | null;
  posterUrl: string | null;
  /** YYYY-MM-DD, or null if TMDB has no date. */
  firstAirDate: string | null;
  tmdbUrl: string;
};

export type TmdbClient = {
  /** Best matches first, at most `MAX_RESULTS`. */
  searchTv(query: string): Promise<TmdbShow[]>;
  getTv(tmdbId: number): Promise<TmdbShow | undefined>;
  findByImdbId(imdbId: string): Promise<TmdbShow | undefined>;
  /** Where the show streams in `region` (e.g. "AU"); undefined if TMDB doesn't know the show. */
  getWatchProviders(tmdbId: number, region: string): Promise<WatchProviders | undefined>;
  /** Genres and production status; undefined if TMDB doesn't know the show. */
  getTvDetails(tmdbId: number): Promise<TmdbShowDetails | undefined>;
};

export type TmdbShowDetails = {
  /** TMDB's genre names, e.g. "Sci-Fi & Fantasy". */
  genres: string[];
  /** TMDB's status, e.g. "Returning Series", "Ended" or "Canceled". */
  status: string | null;
};

/** The ways TMDB (from JustWatch) says a show can be watched without buying or renting it. */
export type WatchOfferType = "flatrate" | "free" | "ads";

export type WatchOffer = {
  providerId: number;
  name: string;
  type: WatchOfferType;
  /** TMDB's display order for the region: lower comes first. */
  priority: number;
};

export type WatchProviders = {
  /** TMDB's "where to watch" page for the show and region, or null if it isn't offered there. */
  link: string | null;
  offers: WatchOffer[];
};

export class TmdbError extends Error {
  constructor(readonly status: number) {
    super(`TMDB request failed with status ${status}`);
    this.name = "TmdbError";
  }
}

type Fetch = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{
  status: number;
  ok: boolean;
  json(): Promise<unknown>;
}>;

const API = "https://api.themoviedb.org/3";
const POSTER_BASE = "https://image.tmdb.org/t/p/w342";
const LOGO_BASE = "https://image.tmdb.org/t/p/w92";

/** A watch provider's logo, from the `logo_path` TMDB gives for it. */
export function logoUrl(logoPath: string): string {
  return `${LOGO_BASE}${logoPath}`;
}
const MAX_RESULTS = 5;

/** `token` is the TMDB "API Read Access Token" (v4 bearer token). */
export function createTmdbClient(options: {
  token: string;
  fetch?: Fetch;
  timeoutMs?: number;
}): TmdbClient {
  const fetch = options.fetch ?? globalThis.fetch;

  async function get(path: string, params: Record<string, string> = {}): Promise<unknown> {
    const url = new URL(`${API}${path}`);
    for (const [key, value] of Object.entries({ language: "en-US", ...params })) {
      url.searchParams.set(key, value);
    }
    const response = await fetch(url.href, {
      headers: { accept: "application/json", authorization: `Bearer ${options.token}` },
      signal: AbortSignal.timeout(options.timeoutMs ?? 5000),
    });
    if (response.status === 404) return undefined;
    if (!response.ok) throw new TmdbError(response.status);
    return response.json();
  }

  return {
    async searchTv(query) {
      const body = await get("/search/tv", { query, include_adult: "false", page: "1" });
      return resultsOf(body, "results").slice(0, MAX_RESULTS);
    },
    async getTv(tmdbId) {
      return toShow(await get(`/tv/${tmdbId}`));
    },
    async findByImdbId(imdbId) {
      const body = await get(`/find/${encodeURIComponent(imdbId)}`, { external_source: "imdb_id" });
      return resultsOf(body, "tv_results")[0];
    },
    async getWatchProviders(tmdbId, region) {
      const body = await get(`/tv/${tmdbId}/watch/providers`);
      if (body === undefined) return undefined;
      return toWatchProviders(
        isRecord(body) && isRecord(body.results) ? body.results[region] : undefined,
      );
    },
    async getTvDetails(tmdbId) {
      const body = await get(`/tv/${tmdbId}`);
      if (!isRecord(body)) return undefined;
      const genres = Array.isArray(body.genres)
        ? body.genres.flatMap((genre) => (isRecord(genre) ? (text(genre.name) ?? []) : []))
        : [];
      return { genres, status: text(body.status) };
    },
  };
}

const OFFER_TYPES: WatchOfferType[] = ["flatrate", "free", "ads"];

// Rent and buy offers are left out.
function toWatchProviders(raw: unknown): WatchProviders {
  if (!isRecord(raw)) return { link: null, offers: [] };
  const offers = OFFER_TYPES.flatMap((type) => {
    const list = raw[type];
    return Array.isArray(list) ? list.flatMap((entry) => toOffer(entry, type)) : [];
  });
  return { link: text(raw.link), offers };
}

function toOffer(raw: unknown, type: WatchOfferType): WatchOffer[] {
  if (
    !isRecord(raw) ||
    typeof raw.provider_id !== "number" ||
    typeof raw.provider_name !== "string"
  ) {
    return [];
  }
  const priority = typeof raw.display_priority === "number" ? raw.display_priority : 9999;
  return [{ providerId: raw.provider_id, name: raw.provider_name, type, priority }];
}

function resultsOf(body: unknown, key: string): TmdbShow[] {
  if (!isRecord(body) || !Array.isArray(body[key])) return [];
  return body[key].map(toShow).filter((show) => show !== undefined);
}

function toShow(raw: unknown): TmdbShow | undefined {
  if (!isRecord(raw) || typeof raw.id !== "number" || typeof raw.name !== "string") {
    return undefined;
  }
  const posterPath = text(raw.poster_path);
  return {
    tmdbId: raw.id,
    name: raw.name,
    originalName: text(raw.original_name) ?? raw.name,
    overview: text(raw.overview),
    posterUrl: posterPath ? `${POSTER_BASE}${posterPath}` : null,
    firstAirDate: text(raw.first_air_date),
    tmdbUrl: `https://www.themoviedb.org/tv/${raw.id}`,
  };
}

function text(value: unknown): string | null {
  return (typeof value === "string" && value.trim()) || null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
