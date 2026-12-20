import type { Cookies } from "@sveltejs/kit";
import { isActionFailure } from "@sveltejs/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { getHiddenServices, setServiceHidden } from "#lib/server/preferences.ts";
import { subscriptionsFor } from "#lib/server/push/subscriptions.ts";
import { listRecommendations } from "#lib/server/recommendations.ts";
import {
  createTestContext,
  fakeCookies,
  insertUser,
  partialEvent,
  redirectLocation,
  signedInLocals,
  titles,
} from "#lib/server/testing.ts";
import { actions, load } from "./+page.server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));
vi.mock("$app/env", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  version: "a1b2c3d@2026-12-19T04:51:16.000Z",
}));
vi.mock("$app/env/private", () => ({
  VAPID_PUBLIC_KEY: "vapid-public-key",
  VAPID_PRIVATE_KEY: "vapid-private-key",
  VAPID_SUBJECT: "mailto:test@example.com",
}));
const { sendNotification } = vi.hoisted(() => ({
  sendNotification: vi.fn<(...args: unknown[]) => Promise<unknown>>(),
}));
vi.mock("web-push", () => ({ sendNotification }));

const ada = signedInLocals("user-a", "ada@example.com");

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada@example.com" });
});

function runLoad(locals: App.Locals, cookies: Cookies) {
  return load(partialEvent<Parameters<typeof load>[0]>({ locals, cookies }));
}

function submit(
  name: keyof typeof actions,
  locals: App.Locals,
  cookies: Cookies,
  fields: Record<string, string | Blob>,
) {
  const body = new FormData();
  for (const [key, value] of Object.entries(fields)) body.set(key, value);
  const url = new URL(`http://localhost/settings?/${name}`);
  const request = new Request(url, { method: "POST", body });
  return actions[name](
    partialEvent<Parameters<(typeof actions)[typeof name]>[0]>({ locals, cookies, request, url }),
  );
}

describe("load", () => {
  it("names the signed-in user's hidden services, by id for unmapped providers", async () => {
    await setServiceHidden(data, "user-a", "binge", true);
    await setServiceHidden(data, "user-a", "tmdb-2285", true);

    expect(await runLoad(ada, fakeCookies().cookies)).toEqual({
      signedIn: true,
      pushPublicKey: "vapid-public-key",
      hiddenServices: [
        { id: "binge", name: "Binge" },
        { id: "tmdb-2285", name: "tmdb-2285" },
      ],
      deployedVersion: "a1b2c3d@2026-12-19T04:51:16.000Z",
    });
  });

  it("reads a signed-out visitor's cookie", async () => {
    const { cookies } = fakeCookies({ "hidden-services": "stan" });

    expect(await runLoad({}, cookies)).toEqual({
      signedIn: false,
      pushPublicKey: null,
      hiddenServices: [{ id: "stan", name: "Stan" }],
      deployedVersion: "a1b2c3d@2026-12-19T04:51:16.000Z",
    });
  });
});

describe("hide and unhide", () => {
  it("saves to the signed-in user's account", async () => {
    const { cookies } = fakeCookies();

    await submit("hide", ada, cookies, { service: "binge" });
    await submit("hide", ada, cookies, { service: "stan" });
    await submit("unhide", ada, cookies, { service: "binge" });

    expect(await getHiddenServices(data, "user-a")).toEqual(["stan"]);
  });

  it("saves to a cookie when signed out", async () => {
    const { jar, cookies } = fakeCookies();

    await submit("hide", {}, cookies, { service: "binge" });

    expect(jar.get("hidden-services")).toBe("binge");
  });

  it("sends the browser back to the list it was posted from", async () => {
    const { cookies } = fakeCookies();

    const location = await redirectLocation(() =>
      submit("hide", ada, cookies, { service: "binge", redirectTo: "/@bo?group=service" }),
    );

    expect(location).toBe("/@bo?group=service");
  });

  it.each(["https://evil.example/", "//evil.example/", "/\\evil.example/"])(
    "does not redirect off the site to %s",
    async (redirectTo) => {
      const { cookies } = fakeCookies();

      expect(await submit("hide", ada, cookies, { service: "binge", redirectTo })).toEqual({
        service: "binge",
        hidden: true,
      });
    },
  );

  it("rejects a malformed service id", async () => {
    const { cookies } = fakeCookies();

    const result = await submit("hide", ada, cookies, { service: "Not An Id" });

    expect(isActionFailure(result)).toBe(true);
    expect(await getHiddenServices(data, "user-a")).toEqual([]);
  });
});

const exportFile = (items: unknown[]) =>
  new File([JSON.stringify({ format: "recommendo-lists", version: 1, items })], "lists.json");
describe("import", () => {
  it("adds the file's items to the signed-in user's lists", async () => {
    const result = await submit("import", ada, fakeCookies().cookies, {
      file: exportFile([{ title: "Silo" }, { title: "Andor", consumedAt: "2026-02-01T00:00:00Z" }]),
    });

    expect(result).toEqual({ imported: { ok: true, added: 2, updated: 0 } });
    expect(titles(await listRecommendations(data, "user-a", { consumed: false }))).toEqual([
      "Silo",
    ]);
    expect(titles(await listRecommendations(data, "user-a", { consumed: true }))).toEqual([
      "Andor",
    ]);
  });

  it("fails without a file", async () => {
    expect(
      await submit("import", ada, fakeCookies().cookies, { file: "not a file" }),
    ).toMatchObject({ status: 400, data: { imported: { ok: false, reason: "unreadable" } } });
  });

  it("sends anonymous visitors to the landing page", async () => {
    const file = exportFile([{ title: "Silo" }]);
    expect(
      await redirectLocation(() => submit("import", {}, fakeCookies().cookies, { file })),
    ).toBe("/");
  });
});

describe("notifications", () => {
  const PHONE = {
    endpoint: "https://fcm.googleapis.com/fcm/send/phone",
    p256dh:
      "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM",
    auth: "tBHItJI5svbpez7KI4CCXg",
  };
  const savedPhone = { endpoint: PHONE.endpoint, keys: { p256dh: PHONE.p256dh, auth: PHONE.auth } };

  it("saves, tests and removes this device", async () => {
    const { cookies } = fakeCookies();

    expect(await submit("subscribe", ada, cookies, PHONE)).toEqual({ push: "subscribed" });
    expect(await subscriptionsFor(data, "user-a")).toEqual([savedPhone]);

    expect(await submit("testPush", ada, cookies, {})).toEqual({
      push: "tested",
      sent: 1,
      failed: 0,
    });
    expect(sendNotification).toHaveBeenCalledWith(savedPhone, expect.any(String), {
      TTL: 86400, // 24 hours
      vapidDetails: {
        subject: "mailto:test@example.com",
        publicKey: "vapid-public-key",
        privateKey: "vapid-private-key",
      },
    });

    expect(await submit("unsubscribe", ada, cookies, { endpoint: PHONE.endpoint })).toEqual({
      push: "unsubscribed",
    });
    expect(await subscriptionsFor(data, "user-a")).toEqual([]);
  });

  it("rejects a subscription that isn't from a push service", async () => {
    const result = await submit("subscribe", ada, fakeCookies().cookies, {
      ...PHONE,
      endpoint: "https://10.0.0.1/push",
    });

    expect(isActionFailure(result) && result.status).toBe(400);
    expect(await subscriptionsFor(data, "user-a")).toEqual([]);
  });

  it("sends anonymous visitors to the landing page", async () => {
    for (const name of ["subscribe", "unsubscribe", "testPush"] as const) {
      expect(await redirectLocation(() => submit(name, {}, fakeCookies().cookies, PHONE))).toBe(
        "/",
      );
    }
  });
});
