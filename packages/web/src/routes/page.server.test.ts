import { describe, expect, it, vi } from "vitest";
import { createTestAuth, createTestContext, redirectLocation } from "#lib/server/testing.ts";
import { actions } from "./+page.server";

vi.mock("#lib/server/auth/auth.ts", async () => ({
  auth: createTestAuth((await createTestContext()).db),
}));

describe("signIn", () => {
  it("redirects to Google", async () => {
    const location = new URL(await redirectLocation(() => actions.signIn()));

    expect(location.origin).toBe("https://accounts.google.com");
  });
});
