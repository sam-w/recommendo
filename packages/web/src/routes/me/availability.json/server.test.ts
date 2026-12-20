import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { setServiceHidden } from "#lib/server/preferences.ts";
import { createRecommendation } from "#lib/server/recommendations.ts";
import {
  createTestContext,
  insertUser,
  partialEvent,
  redirectLocation,
  signedInLocals,
} from "#lib/server/testing.ts";
import { option } from "#lib/testing.ts";
import { GET } from "./+server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));
vi.mock("#lib/server/live.ts", () => ({
  whereToWatch: async () => ({
    "tv:1": { free: [], subscription: [option("stan", "Stan")], tmdbLink: null },
  }),
}));

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(data, { id: "user-b", name: "Bo", email: "bo@example.com" });
});

function get(locals: App.Locals) {
  return GET(partialEvent<Parameters<typeof GET>[0]>({ locals }));
}

describe("GET /me/availability.json", () => {
  it("reports where the user's To consume content streams, and their hidden services", async () => {
    await createRecommendation(data, "user-a", { title: "Silo", kind: "tv", tmdbId: 1 });
    await createRecommendation(data, "user-a", { title: "Heat", kind: "movie", tmdbId: 2 });
    await createRecommendation(data, "user-a", { title: "Seen", tmdbId: 3 }, { consumed: true });
    await createRecommendation(data, "user-b", { title: "Not Ada's", tmdbId: 4 });
    await setServiceHidden(data, "user-a", "binge", true);

    const response = await get(signedInLocals("user-a", "ada@example.com"));

    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(await response.json()).toEqual({
      hiddenServices: ["binge"],
      titles: [
        { id: "id-2", title: "Heat", kind: "movie", services: null },
        { id: "id-1", title: "Silo", kind: "tv", services: [{ id: "stan", name: "Stan" }] },
      ],
    });
  });

  it("sends anonymous visitors to the landing page", async () => {
    expect(await redirectLocation(() => get({}))).toBe("/");
  });
});
