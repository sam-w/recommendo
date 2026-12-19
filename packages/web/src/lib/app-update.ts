// Moving an open app onto the newest deploy. The service worker goes first, so the offline copy
// matches the new build; then the page reloads. Shared with the service worker, so it takes its
// browser globals as arguments.

/** Asks a waiting service worker to take over from the active one. */
export const SKIP_WAITING = "skip-waiting";

/** After this, reload anyway; the new worker then takes over once every window has closed. */
const HANDOVER_TIMEOUT_MS = 10_000;

/** Installs the newest service worker, lets it take over, then reloads. Never throws. */
export async function applyUpdate(
  serviceWorker: ServiceWorkerContainer | undefined,
  reload: () => void,
  timeoutMs = HANDOVER_TIMEOUT_MS,
): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      handOver(serviceWorker),
      new Promise((resolve) => (timer = setTimeout(resolve, timeoutMs))),
    ]);
  } catch {
    // Offline, say: reloading still updates the page.
  } finally {
    clearTimeout(timer);
  }
  reload();
}

async function handOver(serviceWorker: ServiceWorkerContainer | undefined): Promise<void> {
  const registration = await serviceWorker?.getRegistration();
  if (!serviceWorker || !registration) return;
  await registration.update();
  const worker = await installed(registration);
  if (!worker) return;
  const takenOver = new Promise((resolve) =>
    serviceWorker.addEventListener("controllerchange", resolve, { once: true }),
  );
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- a ServiceWorker takes no target origin
  worker.postMessage(SKIP_WAITING);
  await takenOver;
}

/** The new worker once it has installed, or null if there isn't one or its install failed. */
function installed(registration: ServiceWorkerRegistration): Promise<ServiceWorker | null> {
  const worker = registration.installing;
  if (!worker) return Promise.resolve(registration.waiting);
  return new Promise((resolve) => {
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed") resolve(worker);
      else if (worker.state === "redundant") resolve(null);
    });
  });
}
