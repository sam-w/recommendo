// Noticing To consume content that has started streaming on a service the viewer hasn't hidden.
// The server reports where each title streams; the service worker compares that with what it saw
// last time and shows the notifications. Shared with the service worker, so no browser globals.
import { itemContentKey, type ContentKind } from "./content";
import { listHref, myListPath } from "./list-view";
import type { Availability } from "./server/watch/availability";
import { listNames, streamingOptions } from "./streaming";

/** Served at this path; see `routes/me/availability.json`. */
export const AVAILABILITY_PATH = "/me/availability.json";

/** The periodic background sync tag the service worker checks availability for. */
export const AVAILABILITY_SYNC = "availability";

/** The least time between background checks. Where-to-watch data is refreshed daily. */
export const BACKGROUND_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;

/** More titles than this starting to stream at once share one notification. */
const MAX_SEPARATE_NOTIFICATIONS = 3;

export type WatchedTitle = {
  id: string;
  title: string;
  kind: ContentKind;
  /** Where it streams, free or subscription; null when that isn't known, e.g. TMDB failed. */
  services: { id: string; name: string }[] | null;
};

/** What `AVAILABILITY_PATH` returns. */
export type AvailabilityReport = { hiddenServices: string[]; titles: WatchedTitle[] };

/** What the service worker keeps between checks: each title's service ids, by item id. */
export type AvailabilityCheck = { services: Record<string, string[]>; checkedAt: number };

export type NowStreaming = {
  id: string;
  title: string;
  kind: ContentKind;
  /** The names of the services it streams on that aren't hidden. */
  services: string[];
};

export type AvailabilityNotification = { title: string; body: string; url: string; tag: string };

/** The report for a list's items. Items without a TMDB match are left out. */
export function availabilityReport(
  items: { id: string; title: string; kind: ContentKind; tmdbId: number | null }[],
  availability: Record<string, Availability | null>,
  hiddenServices: string[],
): AvailabilityReport {
  const titles = items.flatMap((item): WatchedTitle[] => {
    const key = itemContentKey(item);
    if (key === null) return [];
    const where = availability[key];
    const services = where
      ? streamingOptions(where).map((option) => ({ id: option.serviceId, name: option.name }))
      : null;
    return [{ id: item.id, title: item.title, kind: item.kind, services }];
  });
  return { hiddenServices, titles };
}

/**
 * The titles that streamed on no service outside `report.hiddenServices` last time and do now. A
 * title only counts if it was in `previous`, so the first check, and content just added, never
 * notify. Hidden services are judged as they are now, so unhiding a service doesn't count.
 * Returns the services to remember for next time too.
 */
export function compareAvailability(
  previous: Record<string, string[]> | null,
  report: AvailabilityReport,
): { services: Record<string, string[]>; nowStreaming: NowStreaming[] } {
  const hidden = new Set(report.hiddenServices);
  const before = new Map(Object.entries(previous ?? {}));
  const services = new Map<string, string[]>();
  const nowStreaming: NowStreaming[] = [];

  for (const { id, title, kind, services: current } of report.titles) {
    const last = before.get(id);
    if (current === null) {
      if (last) services.set(id, last);
      continue;
    }
    services.set(
      id,
      current.map((service) => service.id),
    );
    if (!last || last.some((serviceId) => !hidden.has(serviceId))) continue;
    const visible = current.filter((service) => !hidden.has(service.id));
    if (visible.length > 0) {
      nowStreaming.push({ id, title, kind, services: visible.map((service) => service.name) });
    }
  }
  return { services: Object.fromEntries(services), nowStreaming };
}

/** One notification per title, or one for them all when there are many. */
export function availabilityNotifications(
  nowStreaming: NowStreaming[],
): AvailabilityNotification[] {
  if (nowStreaming.length > MAX_SEPARATE_NOTIFICATIONS) {
    return [
      {
        title: `${nowStreaming.length} things on your To consume list are now streaming`,
        body: listNames(nowStreaming.map((title) => title.title)),
        url: myListPath(false),
        tag: AVAILABILITY_SYNC,
      },
    ];
  }
  return nowStreaming.map((title) => ({
    title: `${title.title} is now on ${listNames(title.services)}`,
    body: "From your To consume list.",
    url: `${listHref({ pathname: myListPath(false), search: "" }, { kind: title.kind })}#${title.id}`,
    tag: `${AVAILABILITY_SYNC}-${title.id}`,
  }));
}

/** A stored check, or null if `value` isn't one, e.g. nothing was stored yet. */
export function parseAvailabilityCheck(value: unknown): AvailabilityCheck | null {
  if (!value || typeof value !== "object") return null;
  if (!("services" in value) || !("checkedAt" in value)) return null;
  const { services, checkedAt } = value;
  if (typeof checkedAt !== "number" || !services || typeof services !== "object") return null;
  const parsed: Record<string, string[]> = {};
  for (const [id, serviceIds] of Object.entries(services)) {
    if (!isStringArray(serviceIds)) return null;
    parsed[id] = serviceIds;
  }
  return { services: parsed, checkedAt };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Whether `value` looks like an `AvailabilityReport`, e.g. not from a server on another build. */
export function isAvailabilityReport(value: unknown): value is AvailabilityReport {
  return (
    !!value &&
    typeof value === "object" &&
    "hiddenServices" in value &&
    "titles" in value &&
    Array.isArray(value.hiddenServices) &&
    Array.isArray(value.titles)
  );
}
