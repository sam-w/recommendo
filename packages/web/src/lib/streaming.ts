// What streams where, and leaving out the services a viewer has hidden.
import { itemContentKey, type ContentKind } from "./content";
import type { Availability, WatchOption } from "./server/watch/availability";

/** Every way to stream a title, free first. */
export function streamingOptions(where: Availability): WatchOption[] {
  return [...where.free, ...where.subscription];
}

/** Each title's availability without the services in `hidden`. */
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
 * Splits items into those to show and those only streaming on `hidden` services. Items not
 * streaming anywhere, or whose services aren't known, are shown. `services` names the hidden
 * services that hid something, in the order they were met.
 */
export function splitHidden<T extends { kind: ContentKind; tmdbId: number | null }>(
  items: T[],
  availability: Record<string, Availability | null>,
  hidden: string[],
): { visible: T[]; hidden: T[]; services: string[] } {
  const split = { visible: [] as T[], hidden: [] as T[], services: new Set<string>() };
  for (const item of items) {
    const key = itemContentKey(item);
    const where = key === null ? null : availability[key];
    const options = where ? streamingOptions(where) : [];
    if (options.length > 0 && options.every((option) => hidden.includes(option.serviceId))) {
      split.hidden.push(item);
      for (const option of options) split.services.add(option.name);
    } else {
      split.visible.push(item);
    }
  }
  return { ...split, services: [...split.services] };
}

/** "Binge", "Binge and Stan", "Binge, Stan and Netflix". */
export function listNames(names: string[]): string {
  return names.length < 2
    ? (names[0] ?? "")
    : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
}
