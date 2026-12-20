// Keeps the app and the user's own lists readable offline, shows push notifications, and notifies
// about To consume content that has started streaming.
import { version } from "$app/env";
import { assets, immutable } from "$app/manifest";
import { self } from "$app/service-worker";
import { SKIP_WAITING } from "../lib/app-update.ts";
import {
  AVAILABILITY_PATH,
  AVAILABILITY_SYNC,
  availabilityNotifications,
  compareAvailability,
  isAvailabilityReport,
  parseAvailabilityCheck,
} from "../lib/availability-watch.ts";
import {
  deleteValue,
  getValue,
  notificationsOn,
  setNotificationsOn,
  setValue,
} from "../lib/device-store.ts";
import { NOTIFICATION_ICON, parsePushPayload, sitePath } from "../lib/push-payload.ts";
import { answerWorkerVersion } from "../lib/worker-version.ts";
import {
  cacheKey,
  dataType,
  otherList,
  OWN_LISTS,
  ownListRequest,
  rootPath,
  type OwnList,
} from "./rules.ts";

const ASSETS = `assets-${version}`;
// Personal: cleared on sign-out.
const PAGES = `pages-${version}`;
const IMAGES = `images-${version}`;

const OFFLINE_PAGE = "/offline.html";
const MAX_IMAGES = 300;
const OTHER_LIST_REFRESH_MS = 10 * 60 * 1000;
// Fetches wait for activation, so a slow network mustn't hold it up for long.
const ACTIVATE_FETCH_TIMEOUT_MS = 5000;
// Visiting an own list checks availability at most this often. Background checks are spaced out
// by the browser.
const VISIT_CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;
// Personal, like PAGES: deleted on sign-out.
const AVAILABILITY_CHECK_KEY = "availability-check";

const precached = new Set([...immutable, ...assets].map(({ path }) => rootPath(path)));
const otherListRefreshedAt = new Map<OwnList, number>();

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(ASSETS).then((cache) => cache.addAll([...precached])));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // Every cache belongs to one build: old pages point at that build's assets, which are gone.
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => ![ASSETS, PAGES, IMAGES].includes(key))
          .map((key) => caches.delete(key)),
      );
      // The page that installed this worker loaded without it, and a new build starts with empty
      // caches: fetch the lists now, so they open offline without another visit first.
      await self.clients.claim();
      await Promise.all(
        OWN_LISTS.map((list) => refreshList(list, AbortSignal.timeout(ACTIVATE_FETCH_TIMEOUT_MS))),
      );
    })(),
  );
});

// A new worker waits until every window of the app has closed; the update banner asks it to take
// over sooner. Settings asks which build this worker is.
self.addEventListener("message", (event) => {
  if (event.data === SKIP_WAITING) event.waitUntil(self.skipWaiting());
  answerWorkerVersion(event, version);
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const sameOrigin = url.origin === self.location.origin;

  if (request.method !== "GET") {
    if (sameOrigin && request.method === "POST" && url.pathname === "/sign-out") {
      // The request itself goes through untouched.
      event.waitUntil(forgetUser());
    }
    return;
  }

  if (sameOrigin && precached.has(url.pathname)) {
    event.respondWith(cacheFirst(ASSETS, request));
    return;
  }

  const own = sameOrigin ? ownListRequest(url) : null;
  if (own) {
    event.respondWith(ownList(event, own.list, own.kind, own.store));
    return;
  }

  if (!sameOrigin && request.destination === "image") {
    event.respondWith(listImage(event));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => offlinePage()));
  }
});

/** Network first, so the list is current whenever there's a connection; the cache when not. */
async function ownList(
  event: FetchEvent,
  list: OwnList,
  kind: "page" | "data",
  store: boolean,
): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(event.request);
  } catch {
    const cached = await caches.match(cacheKey(list, kind), { cacheName: PAGES });
    if (cached) return cached;
    return kind === "page" ? offlinePage() : Response.error();
  }

  if (signedOut(response)) {
    event.waitUntil(clearPersonalCaches());
  } else if (store) {
    // Checked after refreshing the other list, which leaves To consume's availability cached.
    event.waitUntil(
      keep(list, kind, response.clone()).then((kept) =>
        kept
          ? refreshOtherList(list).then(() => checkAvailability(VISIT_CHECK_INTERVAL_MS))
          : undefined,
      ),
    );
  }
  return response;
}

/** A redirect away from an own list means the session has gone. */
function signedOut(response: Response): boolean {
  return response.type === "opaqueredirect" || response.redirected;
}

/** Caches a list's page or data if it is the list itself. Returns whether it was kept. */
async function keep(list: OwnList, kind: "page" | "data", response: Response): Promise<boolean> {
  if (response.status !== 200 || response.redirected) return false;
  // Read in full first: a streamed response is only complete once its promises have resolved.
  const body = await response.text();
  if (kind === "data") {
    const type = dataType(body);
    if (type === "redirect") await clearPersonalCaches();
    if (type !== "data") return false;
  }
  const cache = await caches.open(PAGES);
  await cache.put(cacheKey(list, kind), new Response(body, { headers: response.headers }));
  return true;
}

async function refreshOtherList(list: OwnList): Promise<void> {
  const other = otherList(list);
  const last = otherListRefreshedAt.get(other) ?? 0;
  if (Date.now() - last < OTHER_LIST_REFRESH_MS) return;
  otherListRefreshedAt.set(other, Date.now());
  await refreshList(other);
}

/** Fetches a list's page and data into the cache. Signed out, nothing is kept. */
async function refreshList(list: OwnList, signal?: AbortSignal): Promise<void> {
  try {
    const [page, data] = await Promise.all([
      fetch(cacheKey(list, "page"), { headers: { accept: "text/html" }, signal }),
      fetch(cacheKey(list, "data"), { signal }),
    ]);
    await Promise.all([keep(list, "page", page), keep(list, "data", data)]);
  } catch {
    // Offline or failing: the copy already cached stays.
  }
}

/** Posters and service logos on own lists, so the list looks the same offline. */
async function listImage(event: FetchEvent): Promise<Response> {
  const client = event.clientId ? await self.clients.get(event.clientId) : undefined;
  const fromOwnList = client && ownListRequest(new URL(client.url));
  if (!fromOwnList) return fetch(event.request);

  const cache = await caches.open(IMAGES);
  const cached = await cache.match(event.request, { ignoreVary: true });
  if (cached) return cached;
  const response = await fetch(event.request);
  // Images from other sites usually come back opaque: unreadable, but still displayable.
  if (response.ok || response.type === "opaque") {
    event.waitUntil(cache.put(event.request, response.clone()).then(() => trimImages(cache)));
  }
  return response;
}

/** Drops the oldest images past the limit. Opaque responses take a lot of storage quota. */
async function trimImages(cache: Cache): Promise<void> {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, -MAX_IMAGES).map((key) => cache.delete(key)));
}

// `ignoreVary`: servers can send `Vary: Origin`, and scripts and fonts are requested with an Origin
// header the precache requests didn't have. Hashed files are the same either way.
async function cacheFirst(cacheName: string, request: Request): Promise<Response> {
  return (await caches.match(request, { cacheName, ignoreVary: true })) ?? fetch(request);
}

async function offlinePage(): Promise<Response> {
  return (await caches.match(OFFLINE_PAGE, { cacheName: ASSETS })) ?? Response.error();
}

async function clearPersonalCaches(): Promise<void> {
  await Promise.all([caches.delete(PAGES), caches.delete(IMAGES)]);
}

/** On sign-out: nothing of theirs stays readable, and this device stops notifying them. */
async function forgetUser(): Promise<void> {
  const subscription = await self.registration.pushManager?.getSubscription();
  await Promise.all([
    clearPersonalCaches(),
    subscription?.unsubscribe(),
    setNotificationsOn(false).catch(() => undefined),
    deleteValue(AVAILABILITY_CHECK_KEY).catch(() => undefined),
  ]);
}

self.addEventListener("push", (event) => {
  const payload = parsePushPayload(event.data?.json());
  if (!payload) return;
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: NOTIFICATION_ICON,
      data: { url: payload.url },
    }),
  );
});

// Registered by the page when notifications are turned on (`lib/push.ts`).
self.addEventListener("periodicsync", (event) => {
  if (event.tag === AVAILABILITY_SYNC) event.waitUntil(checkAvailability());
});

let availabilityCheck: Promise<void> | undefined;

/**
 * Notifies about To consume content that has started streaming on a service the user hasn't
 * hidden, unless the last check was under `minIntervalMs` ago. Only while notifications are on.
 */
function checkAvailability(minIntervalMs = 0): Promise<void> {
  availabilityCheck ??= runAvailabilityCheck(minIntervalMs).finally(() => {
    availabilityCheck = undefined;
  });
  return availabilityCheck;
}

async function runAvailabilityCheck(minIntervalMs: number): Promise<void> {
  try {
    if (!(await notificationsOn())) return;
    const last = parseAvailabilityCheck(await getValue(AVAILABILITY_CHECK_KEY));
    const now = Date.now();
    if (last && now - last.checkedAt < minIntervalMs) return;

    const response = await fetch(AVAILABILITY_PATH);
    if (!response.ok || signedOut(response)) return;
    const report: unknown = await response.json();
    if (!isAvailabilityReport(report)) return;

    const { services, nowStreaming } = compareAvailability(last?.services ?? null, report);
    await setValue(AVAILABILITY_CHECK_KEY, { services, checkedAt: now });
    await Promise.all(
      availabilityNotifications(nowStreaming).map((notification) =>
        self.registration.showNotification(notification.title, {
          body: notification.body,
          icon: NOTIFICATION_ICON,
          tag: notification.tag,
          data: { url: notification.url },
        }),
      ),
    );
  } catch {
    // Offline or failing: the next check compares against the last services stored.
  }
}

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const data: unknown = event.notification.data;
  const path = data && typeof data === "object" && "url" in data ? data.url : undefined;
  const url = new URL(sitePath(path), self.location.origin);
  event.waitUntil(openOrFocus(url));
});

/** Brings an open window of the app to the notification's page, or opens one. */
async function openOrFocus(url: URL): Promise<void> {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const open = windows.find((client) => new URL(client.url).origin === url.origin);
  if (open) {
    await open.focus();
    await open.navigate(url.href);
    return;
  }
  await self.clients.openWindow(url.href);
}
