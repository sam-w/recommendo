import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import type { DataContext } from "../context";
import { user } from "../db/schema";
import { createTestContext, insertUser } from "../testing";
import {
  deleteSubscription,
  parseSubscription,
  saveSubscription,
  subscriptionsFor,
  type DeviceSubscription,
} from "./subscriptions";

const P256DH =
  "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM";
const AUTH = "tBHItJI5svbpez7KI4CCXg";

const device = (endpoint: string): DeviceSubscription => ({
  endpoint,
  keys: { p256dh: P256DH, auth: AUTH },
});

const fields = (endpoint: string) => ({ endpoint, p256dh: P256DH, auth: AUTH });

describe("parseSubscription", () => {
  it("accepts each known push service", () => {
    for (const endpoint of [
      "https://fcm.googleapis.com/fcm/send/abc",
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/abc",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ]) {
      expect(parseSubscription(fields(endpoint))).toEqual(device(endpoint));
    }
  });

  it("rejects endpoints the server shouldn't post to", () => {
    for (const endpoint of [
      "http://fcm.googleapis.com/fcm/send/abc",
      "https://fcm.googleapis.com:8443/fcm/send/abc",
      "https://evilfcm.googleapis.com.example.com/abc",
      "https://notpush.apple.com.attacker.net/abc",
      "https://localhost/abc",
      "https://10.0.0.1/abc",
      "not a url",
    ]) {
      expect(parseSubscription(fields(endpoint))).toBeNull();
    }
  });

  it("rejects missing or malformed keys", () => {
    const endpoint = "https://fcm.googleapis.com/fcm/send/abc";
    expect(parseSubscription({ endpoint, p256dh: P256DH })).toBeNull();
    expect(parseSubscription({ endpoint, p256dh: "not base64!", auth: AUTH })).toBeNull();
    expect(parseSubscription({ endpoint, p256dh: P256DH, auth: "short" })).toBeNull();
  });
});

describe("subscriptions", () => {
  let ctx: DataContext;

  beforeEach(async () => {
    ctx = await createTestContext();
    await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
    await insertUser(ctx, { id: "user-b", name: "Bo", email: "bo@example.com" });
  });

  it("saves each of a user's devices once", async () => {
    await saveSubscription(ctx, "user-a", device("https://fcm.googleapis.com/fcm/send/phone"));
    await saveSubscription(ctx, "user-a", device("https://web.push.apple.com/laptop"));
    await saveSubscription(ctx, "user-a", device("https://fcm.googleapis.com/fcm/send/phone"));

    expect(await subscriptionsFor(ctx, "user-a")).toEqual([
      device("https://fcm.googleapis.com/fcm/send/phone"),
      device("https://web.push.apple.com/laptop"),
    ]);
  });

  it("moves a device to the account that last saved it", async () => {
    const phone = device("https://fcm.googleapis.com/fcm/send/phone");
    await saveSubscription(ctx, "user-a", phone);
    await saveSubscription(ctx, "user-b", phone);

    expect(await subscriptionsFor(ctx, "user-a")).toEqual([]);
    expect(await subscriptionsFor(ctx, "user-b")).toEqual([phone]);
  });

  it("deletes only the user's own device", async () => {
    const phone = device("https://fcm.googleapis.com/fcm/send/phone");
    await saveSubscription(ctx, "user-a", phone);

    expect(await deleteSubscription(ctx, "user-b", phone.endpoint)).toBe(false);
    expect(await subscriptionsFor(ctx, "user-a")).toEqual([phone]);
    expect(await deleteSubscription(ctx, "user-a", phone.endpoint)).toBe(true);
    expect(await subscriptionsFor(ctx, "user-a")).toEqual([]);
  });

  it("goes when the user is deleted", async () => {
    await saveSubscription(ctx, "user-a", device("https://fcm.googleapis.com/fcm/send/phone"));
    await ctx.db.delete(user).where(eq(user.id, "user-a"));

    expect(await subscriptionsFor(ctx, "user-a")).toEqual([]);
  });
});
