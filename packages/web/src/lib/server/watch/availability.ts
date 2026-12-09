import { and, eq, inArray, lt } from "drizzle-orm";
import { contentKey, type ContentRef } from "../../content";
import type { CacheDb } from "../cache/client";
import { motnLinks, tmdbWatchProviders } from "../cache/schema";
import { logoUrl, type TmdbClient, type WatchProviders } from "../tmdb/client";
import { mapWithLimit } from "../map-with-limit";
import type { MotnClient, MotnOption } from "./motn";
import { serviceForTmdbProvider, type Service } from "./services";

export type WatchOption = {
  serviceId: string;
  name: string;
  /** Straight to the show on the service, when Movie of the Night has one. */
  link: string | null;
  /** The service's logo; null for providers not in services.ts. */
  logoUrl: string | null;
};

export type Availability = {
  free: WatchOption[];
  subscription: WatchOption[];
  /** TMDB's "where to watch" page for the show. */
  tmdbLink: string | null;
};

export type AvailabilityDeps = {
  cache: CacheDb;
  now: () => Date;
  tmdb: Pick<TmdbClient, "getWatchProviders">;
  /** Without it, services have no deep links. */
  motn?: MotnClient;
};

const TMDB_REGION = "AU";
const MOTN_COUNTRY = "au";
const DAY_MS = 24 * 60 * 60 * 1000;
// JustWatch updates TMDB daily.
const TMDB_MAX_AGE_MS = DAY_MS;
// Links rarely change, and the free plan allows 1,000 requests a month.
const MOTN_MAX_AGE_MS = 30 * DAY_MS;
// Inside TMDB's 6-month limit on keeping its data.
const DELETE_AFTER_MS = 90 * DAY_MS;
const MAX_CONCURRENT_SHOWS = 4;

/**
 * Where each show streams in Australia, by `contentKey`, or null if that has never been fetched.
 * Stale data is refreshed; if a refresh fails the older data is used.
 */
export async function getAvailability(
  deps: AvailabilityDeps,
  shows: ContentRef[],
): Promise<Record<string, Availability | null>> {
  const now = deps.now();
  await deleteOldRows(deps.cache, now);
  const unique = [...new Map(shows.map((show) => [contentKey(show.kind, show.tmdbId), show]))];
  if (unique.length === 0) return {};
  // Rows for the same ids in another kind come too, and are ignored.
  const ids = unique.map(([, show]) => show.tmdbId);

  const [providerRows, linkRows] = await Promise.all([
    deps.cache
      .select()
      .from(tmdbWatchProviders)
      .where(
        and(eq(tmdbWatchProviders.region, TMDB_REGION), inArray(tmdbWatchProviders.tmdbId, ids)),
      ),
    deps.cache
      .select()
      .from(motnLinks)
      .where(and(eq(motnLinks.region, TMDB_REGION), inArray(motnLinks.tmdbId, ids))),
  ]);
  const cachedProviders = new Map(
    providerRows.map((row) => [contentKey(row.kind, row.tmdbId), row]),
  );
  const cachedLinks = new Map(linkRows.map((row) => [contentKey(row.kind, row.tmdbId), row]));

  const entries = await mapWithLimit(unique, MAX_CONCURRENT_SHOWS, async ([key, show]) => {
    const providers = await currentProviders(deps, show, cachedProviders.get(key), now);
    if (!providers) return [key, null] as const;
    const links = await currentLinks(deps, show, providers, cachedLinks.get(key), now);
    return [key, merge(providers, links)] as const;
  });
  return Object.fromEntries(entries);
}

async function currentProviders(
  deps: AvailabilityDeps,
  { kind, tmdbId }: ContentRef,
  cached: typeof tmdbWatchProviders.$inferSelect | undefined,
  now: Date,
): Promise<WatchProviders | undefined> {
  if (cached && now.getTime() - cached.fetchedAt.getTime() < TMDB_MAX_AGE_MS) return cached;
  try {
    // A show TMDB doesn't know is cached as streaming nowhere, so it isn't asked for again today.
    const { link, offers } = (await deps.tmdb.getWatchProviders(kind, tmdbId, TMDB_REGION)) ?? {
      link: null,
      offers: [],
    };
    const row = { kind, tmdbId, region: TMDB_REGION, link, offers, fetchedAt: now };
    await deps.cache
      .insert(tmdbWatchProviders)
      .values(row)
      .onConflictDoUpdate({
        target: [tmdbWatchProviders.kind, tmdbWatchProviders.tmdbId, tmdbWatchProviders.region],
        set: { link, offers, fetchedAt: now },
      });
    return row;
  } catch {
    return cached;
  }
}

async function currentLinks(
  deps: AvailabilityDeps,
  { kind, tmdbId }: ContentRef,
  providers: WatchProviders,
  cached: typeof motnLinks.$inferSelect | undefined,
  now: Date,
): Promise<MotnOption[]> {
  const serviceIds = linkableServiceIds(providers);
  if (!deps.motn || serviceIds.length === 0) return cached?.options ?? [];
  const fresh =
    cached &&
    now.getTime() - cached.fetchedAt.getTime() < MOTN_MAX_AGE_MS &&
    cached.serviceIds.join() === serviceIds.join();
  if (fresh) return cached.options;

  try {
    const options = await deps.motn.getLinks(kind, tmdbId, MOTN_COUNTRY);
    await deps.cache
      .insert(motnLinks)
      .values({ kind, tmdbId, region: TMDB_REGION, options, serviceIds, fetchedAt: now })
      .onConflictDoUpdate({
        target: [motnLinks.kind, motnLinks.tmdbId, motnLinks.region],
        set: { options, serviceIds, fetchedAt: now },
      });
    return options;
  } catch {
    return cached?.options ?? [];
  }
}

/** The listed services that Movie of the Night could link to, sorted. */
function linkableServiceIds(providers: WatchProviders): string[] {
  const ids = providers.offers.flatMap(({ providerId }) => {
    const service = serviceForTmdbProvider(providerId);
    return service && service.motnIds.length > 0 ? [service.id] : [];
  });
  return [...new Set(ids)].toSorted();
}

/** One entry per service: tiers and channels merge, and free wins over subscription. */
function merge(providers: WatchProviders, links: MotnOption[]): Availability {
  const byService = new Map<string, { option: WatchOption; free: boolean; priority: number }>();
  for (const offer of providers.offers) {
    const service = serviceForTmdbProvider(offer.providerId);
    const serviceId = service?.id ?? `tmdb-${offer.providerId}`;
    const free = offer.type !== "flatrate";
    const existing = byService.get(serviceId);
    if (existing) {
      existing.free ||= free;
      existing.priority = Math.min(existing.priority, offer.priority);
      continue;
    }
    const option = {
      serviceId,
      name: service?.name ?? offer.name,
      link: service ? linkFor(service, links) : null,
      logoUrl: service ? logoUrl(service.logoPath) : null,
    };
    byService.set(serviceId, { option, free, priority: offer.priority });
  }

  const sorted = [...byService.values()].toSorted(
    (a, b) => a.priority - b.priority || a.option.name.localeCompare(b.option.name),
  );
  return {
    free: sorted.filter((entry) => entry.free).map((entry) => entry.option),
    subscription: sorted.filter((entry) => !entry.free).map((entry) => entry.option),
    tmdbLink: providers.link,
  };
}

/** The service's own link if there is one, otherwise one through an add-on (e.g. Binge on Prime). */
function linkFor(service: Service, links: MotnOption[]): string | null {
  const direct = links.find((o) => o.addonId === null && service.motnIds.includes(o.serviceId));
  const addon = links.find((o) => o.addonId !== null && service.motnIds.includes(o.addonId));
  return (direct ?? addon)?.link ?? null;
}

async function deleteOldRows(cache: CacheDb, now: Date): Promise<void> {
  const cutoff = new Date(now.getTime() - DELETE_AFTER_MS);
  await cache.delete(tmdbWatchProviders).where(lt(tmdbWatchProviders.fetchedAt, cutoff));
  await cache.delete(motnLinks).where(lt(motnLinks.fetchedAt, cutoff));
}
