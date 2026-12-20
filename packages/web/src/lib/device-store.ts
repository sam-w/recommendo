// What this device remembers in IndexedDB for the service worker, which can be stopped at any time
// (caches are for responses). Shared with the page, which turns notifications on and off.

const DB_NAME = "recommendo-worker";
const STORE = "values";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.addEventListener("upgradeneeded", () => request.result.createObjectStore(STORE));
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () => reject(request.error));
  });
}

/** Runs one request in its own transaction; resolves with its result once that has committed. */
async function run<T>(
  mode: IDBTransactionMode,
  request: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const pending = request(transaction.objectStore(STORE));
      transaction.addEventListener("complete", () => resolve(pending.result));
      transaction.addEventListener("error", () => reject(transaction.error));
      transaction.addEventListener("abort", () => reject(transaction.error));
    });
  } finally {
    db.close();
  }
}

export function getValue(key: string): Promise<unknown> {
  return run("readonly", (store) => store.get(key));
}

export async function setValue(key: string, value: unknown): Promise<void> {
  await run("readwrite", (store) => store.put(value, key));
}

export async function deleteValue(key: string): Promise<void> {
  await run("readwrite", (store) => store.delete(key));
}

const NOTIFICATIONS_KEY = "notifications-on";

/** Whether the user turned notifications on for this device, in Settings. */
export async function notificationsOn(): Promise<boolean> {
  return (await getValue(NOTIFICATIONS_KEY)) === true;
}

export function setNotificationsOn(on: boolean): Promise<void> {
  return on ? setValue(NOTIFICATIONS_KEY, true) : deleteValue(NOTIFICATIONS_KEY);
}
