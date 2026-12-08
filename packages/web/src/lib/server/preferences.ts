import type { Cookies } from "@sveltejs/kit";
import { eq } from "drizzle-orm";
import type { DataContext } from "./context";
import { preferences } from "./db/schema";

/** Where signed-out visitors' hidden services are kept: service ids, comma-separated. */
export const HIDDEN_SERVICES_COOKIE = "hidden-services";

// Ids in `watch/services.ts`, or `tmdb-<id>` for providers it doesn't map.
const SERVICE_ID_PATTERN = /^[a-z0-9.-]{1,40}$/;
const MAX_HIDDEN_SERVICES = 100;
const YEAR_S = 365 * 24 * 60 * 60;

export function isServiceId(value: string): boolean {
  return SERVICE_ID_PATTERN.test(value);
}

/** The ids in the cookie; anything malformed is dropped. */
export function parseHiddenServices(value: string | undefined): string[] {
  return cleanIds((value ?? "").split(","));
}

/** `ids` with `serviceId` added (at the end) or removed. */
export function withServiceHidden(ids: string[], serviceId: string, hidden: boolean): string[] {
  const rest = ids.filter((id) => id !== serviceId);
  return hidden ? cleanIds([...rest, serviceId]) : rest;
}

export async function getHiddenServices(ctx: DataContext, userId: string): Promise<string[]> {
  const row = await ctx.db.query.preferences.findFirst({ where: eq(preferences.userId, userId) });
  return row ? cleanIds(row.hiddenServices) : [];
}

export async function setServiceHidden(
  ctx: DataContext,
  userId: string,
  serviceId: string,
  hidden: boolean,
): Promise<string[]> {
  const hiddenServices = withServiceHidden(await getHiddenServices(ctx, userId), serviceId, hidden);
  const updatedAt = ctx.now();
  await ctx.db
    .insert(preferences)
    .values({ userId, hiddenServices, updatedAt })
    .onConflictDoUpdate({ target: preferences.userId, set: { hiddenServices, updatedAt } });
  return hiddenServices;
}

type Viewer = { locals: App.Locals; cookies: Cookies };

/** The services whoever is viewing has hidden: from their account if signed in, else the cookie. */
export async function viewerHiddenServices(ctx: DataContext, viewer: Viewer): Promise<string[]> {
  if (viewer.locals.user) return getHiddenServices(ctx, viewer.locals.user.id);
  return parseHiddenServices(viewer.cookies.get(HIDDEN_SERVICES_COOKIE));
}

export async function setViewerServiceHidden(
  ctx: DataContext,
  viewer: Viewer,
  serviceId: string,
  hidden: boolean,
): Promise<void> {
  if (viewer.locals.user) {
    await setServiceHidden(ctx, viewer.locals.user.id, serviceId, hidden);
    return;
  }
  const ids = withServiceHidden(
    parseHiddenServices(viewer.cookies.get(HIDDEN_SERVICES_COOKIE)),
    serviceId,
    hidden,
  );
  if (ids.length === 0) {
    viewer.cookies.delete(HIDDEN_SERVICES_COOKIE, { path: "/" });
  } else {
    viewer.cookies.set(HIDDEN_SERVICES_COOKIE, ids.join(","), {
      path: "/",
      maxAge: YEAR_S,
      sameSite: "lax",
    });
  }
}

/** Valid, distinct ids, oldest first, keeping the newest when there are too many. */
function cleanIds(ids: string[]): string[] {
  return [...new Set(ids.filter(isServiceId))].slice(-MAX_HIDDEN_SERVICES);
}
