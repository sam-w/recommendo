import type { ContentKind } from "../../content";

/** A link to watch a show, from Movie of the Night's Streaming Availability API. */
export type MotnOption = {
  /** MotN's service id, e.g. `netflix`, `abciview`, `prime`. */
  serviceId: string;
  /** Set when the show is in an add-on bought through the service, e.g. `bingeau` on `prime`. */
  addonId: string | null;
  type: "free" | "subscription" | "addon";
  link: string;
};

export type MotnClient = {
  /** Free, subscription and add-on links in `country` (e.g. "au"); [] if MotN doesn't know the title. */
  getLinks(kind: ContentKind, tmdbId: number, country: string): Promise<MotnOption[]>;
};

export class MotnError extends Error {
  constructor(readonly status: number) {
    super(`Movie of the Night request failed with status ${status}`);
    this.name = "MotnError";
  }
}

type Fetch = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<{ status: number; ok: boolean; json(): Promise<unknown> }>;

const API = "https://api.movieofthenight.com/v4";

export function createMotnClient(options: {
  apiKey: string;
  fetch?: Fetch;
  timeoutMs?: number;
}): MotnClient {
  const fetch = options.fetch ?? globalThis.fetch;

  return {
    async getLinks(kind, tmdbId, country) {
      const url = new URL(`${API}/shows/${kind}/${tmdbId}`);
      url.searchParams.set("country", country);
      // Links to the series as a whole, not to each season and episode.
      if (kind === "tv") url.searchParams.set("series_granularity", "show");
      const response = await fetch(url.href, {
        headers: { accept: "application/json", "x-api-key": options.apiKey },
        signal: AbortSignal.timeout(options.timeoutMs ?? 5000),
      });
      if (response.status === 404) return [];
      if (!response.ok) throw new MotnError(response.status);
      const body = await response.json();
      const list =
        isRecord(body) && isRecord(body.streamingOptions) ? body.streamingOptions[country] : [];
      return Array.isArray(list) ? list.flatMap(toOption) : [];
    },
  };
}

function toOption(raw: unknown): MotnOption[] {
  if (!isRecord(raw) || !isRecord(raw.service)) return [];
  const { service, addon, type, link } = raw;
  if (typeof service.id !== "string" || typeof type !== "string" || typeof link !== "string") {
    return [];
  }
  if (!isOptionType(type)) return [];
  const addonId = isRecord(addon) && typeof addon.id === "string" ? addon.id : null;
  return [{ serviceId: service.id, addonId, type, link }];
}

// Rent and buy are left out.
function isOptionType(type: string): type is MotnOption["type"] {
  return type === "free" || type === "subscription" || type === "addon";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
