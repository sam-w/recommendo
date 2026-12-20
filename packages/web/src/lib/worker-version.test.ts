import { describe, expect, it, vi } from "vitest";
import { SKIP_WAITING } from "./app-update";
import { answerWorkerVersion, WORKER_VERSION, workerStatus } from "./worker-version";

const BUILD = "a1b2c3d@2026-12-19T04:51:16.000Z";

/** A service worker that hands each message to `onmessage`, as the browser would. */
function fakeWorker(onmessage: (event: { data: unknown; ports: MessagePort[] }) => void) {
  return {
    postMessage: (data: unknown, transfer: Transferable[]) => {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- workerStatus sends only ports
      onmessage({ data, ports: transfer as MessagePort[] });
    },
  };
}

const answering = () => fakeWorker((event) => answerWorkerVersion(event, BUILD));
const silent = () => fakeWorker(() => {});

type Workers = { active?: unknown; installing?: unknown; waiting?: unknown };

function container(getRegistration: () => Promise<Workers | undefined>) {
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- workerStatus uses only this member
  return { getRegistration } as unknown as ServiceWorkerContainer;
}

const registered = (workers: Workers) =>
  container(async () => ({ active: null, installing: null, waiting: null, ...workers }));

describe("workerStatus", () => {
  it("gets the active worker's build from its answer", async () => {
    expect(await workerStatus(registered({ active: answering() }))).toEqual({
      active: { status: "answered", name: BUILD },
      newer: null,
    });
  });

  it("stops waiting for a worker that doesn't answer", async () => {
    expect(await workerStatus(registered({ active: silent() }), 10)).toEqual({
      active: { status: "silent" },
      newer: null,
    });
  });

  it("finds none without an active worker", async () => {
    const none = { active: { status: "none" }, newer: null };

    expect(await workerStatus(undefined)).toEqual(none);
    expect(await workerStatus(container(async () => undefined))).toEqual(none);
    expect(await workerStatus(registered({}))).toEqual(none);
    expect(await workerStatus(container(() => Promise.reject(new Error("SecurityError"))))).toEqual(
      none,
    );
  });

  it("notices a newer worker installing or waiting to take over", async () => {
    const active = answering();

    expect(await workerStatus(registered({ active, installing: silent() }))).toMatchObject({
      newer: "installing",
    });
    expect(await workerStatus(registered({ active, waiting: silent() }))).toMatchObject({
      newer: "waiting",
    });
    expect(
      await workerStatus(registered({ active, installing: silent(), waiting: silent() })),
    ).toMatchObject({ newer: "waiting" });
  });

  it("notices the first worker installing when there's none active yet", async () => {
    expect(await workerStatus(registered({ installing: silent() }))).toEqual({
      active: { status: "none" },
      newer: "installing",
    });
  });
});

describe("answerWorkerVersion", () => {
  it("answers only the version question", () => {
    const postMessage = vi.fn<(message: unknown) => void>();
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- only postMessage is used
    const ports = [{ postMessage } as unknown as MessagePort];

    answerWorkerVersion({ data: SKIP_WAITING, ports }, BUILD);
    answerWorkerVersion({ data: WORKER_VERSION, ports }, BUILD);

    expect(postMessage.mock.calls).toEqual([[BUILD]]);
  });
});
