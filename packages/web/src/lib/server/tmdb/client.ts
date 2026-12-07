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
  };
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
