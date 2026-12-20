// Browser side of notifications: what this device can do, and turning them on and off. The service
// worker shows them: its own about newly streaming content, and push from the server
// (`src/lib/server/push/`) when this server has VAPID keys.
import { deserialize } from "$app/forms";
import { AVAILABILITY_SYNC, BACKGROUND_CHECK_INTERVAL_MS } from "./availability-watch";
import { notificationsOn, setNotificationsOn } from "./device-store";
import { NOTIFICATION_ICON, TEST_NOTIFICATION } from "./push-payload";

export type PushState =
  /** The browser can't show notifications from a service worker. */
  | "unsupported"
  /** iPhone and iPad only offer notifications to apps added to the Home Screen. */
  | "install-first"
  /** The user said no; only the browser's site settings can undo that. */
  | "blocked"
  | "off"
  | "on";

/**
 * Whether notifications are on for this device. When they are and this server sends push
 * (`publicKey`), this device's push subscription is saved again.
 */
export async function pushState(publicKey: string | null): Promise<PushState> {
  if (!("serviceWorker" in navigator) || !("Notification" in window)) {
    return appleMobile() && !standalone() ? "install-first" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted" || !(await notificationsOn())) return "off";
  await savePush(await navigator.serviceWorker.ready, publicKey);
  return "on";
}

/**
 * Asks permission (call it from a click) and turns notifications on for this device, subscribing it
 * to push when this server sends push (`publicKey`). Returns the resulting state.
 */
export async function turnOn(publicKey: string | null): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  await setNotificationsOn(true);
  await savePush(await navigator.serviceWorker.ready, publicKey);
  return "on";
}

export async function turnOff(): Promise<PushState> {
  await setNotificationsOn(false);
  const registration = await navigator.serviceWorker.ready;
  const subscription = await pushManager(registration)?.getSubscription();
  if (subscription) {
    await post("unsubscribe", { endpoint: subscription.endpoint });
    await subscription.unsubscribe();
  }
  await registration.periodicSync?.unregister(AVAILABILITY_SYNC).catch(() => undefined);
  return "off";
}

/**
 * Asks the browser to wake the service worker now and then to check for To consume content that
 * has started streaming. Call it while notifications are on. Returns whether the browser will:
 * only Chromium can, and only for an installed app. Otherwise the worker checks when a list opens.
 */
export async function checkInBackground(): Promise<boolean> {
  const { periodicSync } = await navigator.serviceWorker.ready;
  if (!periodicSync) return false;
  try {
    // Rejected without the permission, which Chromium grants installed apps.
    await periodicSync.register(AVAILABILITY_SYNC, { minInterval: BACKGROUND_CHECK_INTERVAL_MS });
    return true;
  } catch {
    return false;
  }
}

/**
 * Sends a test notification by push to each of the user's devices, or without push shows one on
 * this device only. Returns how many devices got it.
 */
export async function sendTest(publicKey: string | null): Promise<number> {
  if (!publicKey) {
    const { title, body, url } = TEST_NOTIFICATION;
    const registration = await navigator.serviceWorker.ready;
    await registration.showNotification(title, { body, icon: NOTIFICATION_ICON, data: { url } });
    return 1;
  }
  const result = await postResult("testPush", {});
  return result.type === "success" && typeof result.data?.sent === "number" ? result.data.sent : 0;
}

/** The push manager, on browsers that have push. */
function pushManager(registration: ServiceWorkerRegistration): PushManager | undefined {
  return "PushManager" in window ? registration.pushManager : undefined;
}

/**
 * Subscribes this device to push, if this server sends push (`publicKey`), and saves the
 * subscription for the user. Notifications from the service worker work without it.
 */
async function savePush(
  registration: ServiceWorkerRegistration,
  publicKey: string | null,
): Promise<void> {
  const manager = pushManager(registration);
  if (!publicKey || !manager) return;
  try {
    // Saved even if it already exists, in case the server forgot it, e.g. after a push service
    // reported it gone.
    const subscription =
      (await manager.getSubscription()) ??
      (await manager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: base64UrlBytes(publicKey),
      }));
    await post("subscribe", subscriptionFields(subscription));
  } catch {
    // No push service, e.g. a browser that has turned it off: the next visit to Settings retries.
  }
}

function subscriptionFields(subscription: PushSubscription): Record<string, string> {
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint: endpoint ?? "", p256dh: keys?.p256dh ?? "", auth: keys?.auth ?? "" };
}

async function post(action: string, fields: Record<string, string>): Promise<boolean> {
  return (await postResult(action, fields)).type === "success";
}

/** Calls one of `/settings`'s form actions, as `use:enhance` would. */
async function postResult(action: string, fields: Record<string, string>) {
  const body = new FormData();
  for (const [name, value] of Object.entries(fields)) body.set(name, value);
  const response = await fetch(`/settings?/${action}`, {
    method: "POST",
    body,
    headers: { "x-sveltekit-action": "true" },
  });
  return deserialize<Record<string, unknown>, Record<string, unknown>>(await response.text());
}

function appleMobile(): boolean {
  // iPadOS reports itself as a Mac, but Macs have no touch screen.
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1)
  );
}

function standalone(): boolean {
  return matchMedia("(display-mode: standalone)").matches;
}

/** VAPID public keys come base64url-encoded; the push manager wants the bytes. */
function base64UrlBytes(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/");
  const binary = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, "="));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
