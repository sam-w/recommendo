/** What the server sends in a push message; the service worker shows it as a notification. */
export type PushPayload = {
  title: string;
  body: string;
  /** Opened when the notification is clicked. A path on this site. */
  url: string;
};

export const NOTIFICATION_ICON = "/icons/icon-192.png";

/** Shows that notifications reach a device: sent by push, or shown by this device without it. */
export const TEST_NOTIFICATION: PushPayload = {
  title: "Recommend-o",
  body: "Notifications work on this device. You'll get one when something on your To consume list starts streaming.",
  url: "/me",
};

/** The payload in a push message, or null if it isn't one of ours. */
export function parsePushPayload(value: unknown): PushPayload | null {
  if (!value || typeof value !== "object") return null;
  if (!("title" in value) || !("body" in value) || !("url" in value)) return null;
  const { title, body, url } = value;
  if (typeof title !== "string" || typeof body !== "string" || typeof url !== "string") return null;
  return { title, body, url: sitePath(url) };
}

/** `url` if it is a path on this site; otherwise the user's list. */
export function sitePath(url: unknown): string {
  return typeof url === "string" && url.startsWith("/") && !url.startsWith("//") ? url : "/me";
}
