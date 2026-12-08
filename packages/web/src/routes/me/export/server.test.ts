import { beforeEach, describe, expect, it, vi } from "vitest";
import { data } from "#lib/server/db/index.ts";
import { createRecommendation } from "#lib/server/recommendations.ts";
import {
  createTestContext,
  insertUser,
  partialEvent,
  redirectLocation,
  signedInLocals,
} from "#lib/server/testing.ts";
import { GET } from "./+server";

vi.mock("#lib/server/db/index.ts", () => ({ data: {} }));

beforeEach(async () => {
  Object.assign(data, await createTestContext());
  await insertUser(data, { id: "user-a", name: "Ada", email: "ada@example.com" });
});

function get(locals: App.Locals) {
  const url = new URL("http://localhost:5173/me/export");
  return GET(partialEvent<Parameters<typeof GET>[0]>({ locals, url }));
}

describe("GET /me/export", () => {
  it("downloads the signed-in user's lists, named for the environment and date", async () => {
    await createRecommendation(data, "user-a", { title: "Silo" });

    const response = await get(signedInLocals("user-a", "ada@example.com"));

    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="recommendo-localhost-2026-01-01.json"',
    );
    expect(await response.json()).toMatchObject({
      format: "recommendo-lists",
      items: [{ title: "Silo" }],
    });
  });

  it("sends anonymous visitors to the landing page", async () => {
    expect(await redirectLocation(() => get({}))).toBe("/");
  });
});
