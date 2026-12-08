import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DataContext } from "../context";
import { createTestContext, insertUser } from "../testing";
import { sendToUser, type PushSender } from "./send";
import { saveSubscription, subscriptionsFor, type DeviceSubscription } from "./subscriptions";

const device = (endpoint: string): DeviceSubscription => ({
  endpoint,
  keys: { p256dh: "p256dh-key-for-tests-only", auth: "auth-key-for-tests" },
});
const PHONE = device("https://fcm.googleapis.com/fcm/send/phone");
const LAPTOP = device("https://web.push.apple.com/laptop");
const PAYLOAD = { title: "Hello", body: "A test", url: "/me" };

/** A push service that refuses each endpoint in `refusals` with its status code. */
function fakeSender(refusals: Record<string, number> = {}) {
  return vi.fn<PushSender>(async (subscription) => {
    const statusCode = refusals[subscription.endpoint];
    if (statusCode) throw Object.assign(new Error("refused"), { statusCode });
  });
}

describe("sendToUser", () => {
  let ctx: DataContext;

  beforeEach(async () => {
    ctx = await createTestContext();
    await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
    await insertUser(ctx, { id: "user-b", name: "Bo", email: "bo@example.com" });
    await saveSubscription(ctx, "user-a", PHONE);
    await saveSubscription(ctx, "user-a", LAPTOP);
    await saveSubscription(ctx, "user-b", device("https://fcm.googleapis.com/fcm/send/bo"));
  });

  it("sends the payload to each of the user's devices only", async () => {
    const send = fakeSender();

    expect(await sendToUser(ctx, send, "user-a", PAYLOAD)).toEqual({ sent: 2, failed: 0 });
    expect(send.mock.calls.map(([subscription]) => subscription.endpoint).toSorted()).toEqual([
      PHONE.endpoint,
      LAPTOP.endpoint,
    ]);
    expect(JSON.parse(send.mock.calls[0]?.[1] ?? "")).toEqual(PAYLOAD);
  });

  it("forgets devices the push service says are gone", async () => {
    const send = fakeSender({ [PHONE.endpoint]: 410, [LAPTOP.endpoint]: 404 });

    expect(await sendToUser(ctx, send, "user-a", PAYLOAD)).toEqual({ sent: 0, failed: 2 });
    expect(await subscriptionsFor(ctx, "user-a")).toEqual([]);
  });

  it("keeps devices after other failures", async () => {
    const send = fakeSender({ [PHONE.endpoint]: 500 });

    expect(await sendToUser(ctx, send, "user-a", PAYLOAD)).toEqual({ sent: 1, failed: 1 });
    expect(await subscriptionsFor(ctx, "user-a")).toHaveLength(2);
  });

  it("sends nothing to a user without devices", async () => {
    await insertUser(ctx, { id: "user-c", name: "Cy", email: "cy@example.com" });
    const send = fakeSender();

    expect(await sendToUser(ctx, send, "user-c", PAYLOAD)).toEqual({ sent: 0, failed: 0 });
    expect(send).not.toHaveBeenCalled();
  });
});
