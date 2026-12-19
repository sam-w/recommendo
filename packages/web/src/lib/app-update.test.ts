import { afterEach, describe, expect, it, vi } from "vitest";
import { applyUpdate, SKIP_WAITING } from "./app-update";

class FakeWorker extends EventTarget {
  messages: unknown[] = [];

  constructor(public state: ServiceWorkerState) {
    super();
  }

  postMessage(message: unknown) {
    this.messages.push(message);
  }

  become(state: ServiceWorkerState) {
    this.state = state;
    this.dispatchEvent(new Event("statechange"));
  }
}

/** A service worker container whose registration has these workers after `update()`. */
function container(
  workers: { installing?: FakeWorker; waiting?: FakeWorker } = {},
  update: () => Promise<void> = async () => {},
) {
  const registration = {
    installing: null,
    waiting: null,
    ...workers,
    update: vi.fn<() => Promise<void>>(update),
  };
  const serviceWorker = Object.assign(new EventTarget(), {
    getRegistration: async () => registration,
  });
  return {
    registration,
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- applyUpdate uses only these members
    serviceWorker: serviceWorker as unknown as ServiceWorkerContainer,
    takeOver: () => serviceWorker.dispatchEvent(new Event("controllerchange")),
  };
}

/** Lets pending promises run. */
const settle = () => new Promise((resolve) => setImmediate(resolve));

afterEach(() => {
  vi.useRealTimers();
});

describe("applyUpdate", () => {
  it("checks for a new worker, asks it to take over, and reloads once it has", async () => {
    const waiting = new FakeWorker("installed");
    const { registration, serviceWorker, takeOver } = container({ waiting });
    const reload = vi.fn<() => void>();

    const done = applyUpdate(serviceWorker, reload);
    await settle();

    expect(registration.update).toHaveBeenCalledOnce();
    expect(waiting.messages).toEqual([SKIP_WAITING]);
    expect(reload).not.toHaveBeenCalled();

    takeOver();
    await done;
    expect(reload).toHaveBeenCalledOnce();
  });

  it("waits for a new worker to finish installing before asking it", async () => {
    const installing = new FakeWorker("installing");
    const { serviceWorker, takeOver } = container({ installing });
    const reload = vi.fn<() => void>();

    const done = applyUpdate(serviceWorker, reload);
    await settle();
    expect(installing.messages).toEqual([]);

    installing.become("installed");
    await settle();
    expect(installing.messages).toEqual([SKIP_WAITING]);

    takeOver();
    await done;
    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads straight away when there is no new worker", async () => {
    const { serviceWorker } = container();
    const reload = vi.fn<() => void>();

    await applyUpdate(serviceWorker, reload);

    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads without asking when the new worker fails to install", async () => {
    const installing = new FakeWorker("installing");
    const { serviceWorker } = container({ installing });
    const reload = vi.fn<() => void>();

    const done = applyUpdate(serviceWorker, reload);
    await settle();
    installing.become("redundant");
    await done;

    expect(installing.messages).toEqual([]);
    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads when the browser has no service worker", async () => {
    const reload = vi.fn<() => void>();

    await applyUpdate(undefined, reload);

    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads when the check for a new worker fails, as it does offline", async () => {
    const { serviceWorker } = container({}, () => Promise.reject(new TypeError("offline")));
    const reload = vi.fn<() => void>();

    await applyUpdate(serviceWorker, reload);

    expect(reload).toHaveBeenCalledOnce();
  });

  it("reloads anyway when the new worker doesn't take over in time", async () => {
    vi.useFakeTimers();
    const { serviceWorker } = container({ waiting: new FakeWorker("installed") });
    const reload = vi.fn<() => void>();

    const done = applyUpdate(serviceWorker, reload, 1000);
    await vi.advanceTimersByTimeAsync(999);
    expect(reload).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1);
    await done;
    expect(reload).toHaveBeenCalledOnce();
  });
});
