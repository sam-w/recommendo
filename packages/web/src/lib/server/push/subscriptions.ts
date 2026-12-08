import { and, eq } from "drizzle-orm";
import type { DataContext } from "../context";
import { pushSubscription } from "../db/schema";

/** A browser's push subscription, in the shape `PushSubscription.toJSON()` gives. */
export type DeviceSubscription = {
  endpoint: string;
  keys: { p256dh: string; auth: string };
};

// The server posts to whatever endpoint is saved, so only real push services are accepted:
// Chrome and Edge (FCM), Firefox, Safari, and Windows.
const PUSH_SERVICE_HOSTS = [
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "push.apple.com",
  "notify.windows.com",
];
const MAX_ENDPOINT_LENGTH = 1000;
const BASE64URL = /^[A-Za-z0-9_-]{16,200}={0,2}$/;

/** A subscription from untrusted input, or null if it isn't one from a known push service. */
export function parseSubscription(fields: {
  endpoint?: string;
  p256dh?: string;
  auth?: string;
}): DeviceSubscription | null {
  const { endpoint, p256dh, auth } = fields;
  if (!endpoint || !p256dh || !auth || endpoint.length > MAX_ENDPOINT_LENGTH) return null;
  if (!BASE64URL.test(p256dh) || !BASE64URL.test(auth)) return null;
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return null;
  }
  const known = PUSH_SERVICE_HOSTS.some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
  if (url.protocol !== "https:" || url.port !== "" || !known) return null;
  return { endpoint, keys: { p256dh, auth } };
}

/** Saves the device for `userId`. A device that signs in to another account moves to it. */
export async function saveSubscription(
  ctx: DataContext,
  userId: string,
  subscription: DeviceSubscription,
): Promise<void> {
  const row = {
    userId,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    createdAt: ctx.now(),
  };
  await ctx.db
    .insert(pushSubscription)
    .values({ endpoint: subscription.endpoint, ...row })
    .onConflictDoUpdate({ target: pushSubscription.endpoint, set: row });
}

/** Removes one of the user's devices. Returns whether it was theirs. */
export async function deleteSubscription(
  ctx: DataContext,
  userId: string,
  endpoint: string,
): Promise<boolean> {
  const deleted = await ctx.db
    .delete(pushSubscription)
    .where(and(eq(pushSubscription.endpoint, endpoint), eq(pushSubscription.userId, userId)))
    .returning({ endpoint: pushSubscription.endpoint });
  return deleted.length > 0;
}

export async function subscriptionsFor(
  ctx: DataContext,
  userId: string,
): Promise<DeviceSubscription[]> {
  const rows = await ctx.db
    .select()
    .from(pushSubscription)
    .where(eq(pushSubscription.userId, userId));
  return rows.map((row) => ({
    endpoint: row.endpoint,
    keys: { p256dh: row.p256dh, auth: row.auth },
  }));
}
