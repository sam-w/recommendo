// Browser side of push notifications: what this device can do, and turning them on and off.
// The server side is `src/lib/server/push/`; the service worker shows the notifications.
import { deserialize } from "$app/forms";
import { AVAILABILITY_SYNC, BACKGROUND_CHECK_INTERVAL_MS } from "./availability-watch";

export type PushState =
  /** The browser has no web push. */
  | "unsupported"
  /** iPhone and iPad only offer push to apps added to the Home Screen. */
  | "install-first"
  /** The user said no; only the browser's site settings can undo that. */
  | "blocked"
  | "off"
  | "on";

/** This device's subscription, if it has one. */
async function deviceSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.ready;
  return registration.pushManager.getSubscription();
}

export async function pushState(): Promise<PushState> {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return appleMobile() && !standalone() ? "install-first" : "unsupported";
  }
  if (Notification.permission === "denied") return "blocked";
  const subscription = await deviceSubscription();
  if (!subscription) return "off";
  // Saved again in case the server forgot it, e.g. after a push service reported it gone.
  await post("subscribe", subscriptionFields(subscription));
  return "on";
}

/** Asks permission (call it from a click) and saves this device. Returns the resulting state. */
export async function turnOn(publicKey: string): Promise<PushState> {
  const permission = await Notification.requestPermission();
  if (permission === "denied") return "blocked";
  if (permission !== "granted") return "off";
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: base64UrlBytes(publicKey),
  });
  const saved = await post("subscribe", subscriptionFields(subscription));
  if (saved) return "on";
  await subscription.unsubscribe();
  return "off";
}

export async function turnOff(): Promise<PushState> {
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.getSubscription();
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

/** Sends a test notification to each of the user's devices. Returns how many got it. */
export async function sendTest(): Promise<number> {
  const result = await postResult("testPush", {});
  return result.type === "success" && typeof result.data?.sent === "number" ? result.data.sent : 0;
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
