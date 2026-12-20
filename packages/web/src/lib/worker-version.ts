// Asking the installed service worker which build it is, for Settings. Shared with the service
// worker, so it takes its browser globals as arguments.

/** Asks a service worker for its `version.name`. It replies on the port sent with the message. */
export const WORKER_VERSION = "worker-version";

/** Workers built before this message never answer. */
const ANSWER_TIMEOUT_MS = 3000;

/** `none`: no active service worker, or a browser without them. `silent`: no reply in time. */
export type ActiveWorker =
  | { status: "answered"; name: string }
  | { status: "none" }
  | { status: "silent" };

export interface WorkerStatus {
  active: ActiveWorker;
  /** A newer worker the browser has fetched but not switched to yet. */
  newer: "installing" | "waiting" | null;
}

/** Asks the active service worker which build it is, and looks for a newer one. Never throws. */
export async function workerStatus(
  serviceWorker: ServiceWorkerContainer | undefined,
  timeoutMs = ANSWER_TIMEOUT_MS,
): Promise<WorkerStatus> {
  const registration = await serviceWorker?.getRegistration().catch(() => undefined);
  const active = await askVersion(registration?.active, timeoutMs);
  // Read after the answer, which can take a while: a newer worker may have finished installing.
  const newer = registration?.waiting ? "waiting" : registration?.installing ? "installing" : null;
  return { active, newer };
}

async function askVersion(
  worker: ServiceWorker | null | undefined,
  timeoutMs: number,
): Promise<ActiveWorker> {
  if (!worker) return { status: "none" };

  const { port1, port2 } = new MessageChannel();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<ActiveWorker>((resolve) => {
      port1.addEventListener("message", ({ data }) =>
        resolve(
          typeof data === "string" ? { status: "answered", name: data } : { status: "silent" },
        ),
      );
      port1.start();
      timer = setTimeout(() => resolve({ status: "silent" }), timeoutMs);
      worker.postMessage(WORKER_VERSION, [port2]);
    });
  } finally {
    clearTimeout(timer);
    port1.close();
  }
}

/** The service worker's side: replies with `name` if `event` asks for it. */
export function answerWorkerVersion(
  event: { data: unknown; ports: readonly MessagePort[] },
  name: string,
): void {
  if (event.data === WORKER_VERSION) event.ports[0]?.postMessage(name);
}
