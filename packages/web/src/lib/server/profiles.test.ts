import { beforeEach, describe, expect, it } from "vitest";
import type { DataContext } from "./context";
import { getProfile, setHandle, suggestHandle } from "./profiles";
import { createTestContext, insertUser } from "./testing";

let ctx: DataContext;

beforeEach(async () => {
  ctx = await createTestContext();
  await insertUser(ctx, { id: "user-a", name: "Ada", email: "ada@example.com" });
  await insertUser(ctx, { id: "user-b", name: "Bo", email: "bo@example.com" });
});

describe("setHandle", () => {
  it("claims a handle, normalising case and a leading @", async () => {
    expect(await setHandle(ctx, "user-a", "  @Ada-L  ")).toEqual({
      ok: true,
      profile: {
        userId: "user-a",
        handle: "ada-l",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
  });

  it("changes an existing handle and keeps the original creation time", async () => {
    await setHandle(ctx, "user-a", "ada");

    expect(await setHandle(ctx, "user-a", "lovelace")).toEqual({
      ok: true,
      profile: {
        userId: "user-a",
        handle: "lovelace",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
  });

  it("lets a user re-save their own handle", async () => {
    await setHandle(ctx, "user-a", "ada");

    expect(await setHandle(ctx, "user-a", "ADA")).toEqual({
      ok: true,
      profile: {
        userId: "user-a",
        handle: "ada",
        createdAt: new Date("2026-01-01T00:00:00.000Z"),
      },
    });
  });

  it("rejects a handle another user has, in any case", async () => {
    await setHandle(ctx, "user-a", "ada");

    expect(await setHandle(ctx, "user-b", "Ada")).toEqual({ ok: false, error: "taken" });
    expect(await getProfile(ctx, "user-b")).toBeUndefined();
  });

  it.each([
    ["ab", "too short"],
    ["a".repeat(31), "too long"],
    ["-ada", "leading hyphen"],
    ["ada-", "trailing hyphen"],
    ["ada_l", "underscore"],
    ["ada l", "space"],
    ["", "empty"],
  ])("rejects %j (%s) as invalid", async (handle) => {
    expect(await setHandle(ctx, "user-a", handle)).toEqual({ ok: false, error: "invalid" });
  });

  it.each(["admin", "Help", "@recommendo"])("rejects reserved handle %j", async (handle) => {
    expect(await setHandle(ctx, "user-a", handle)).toEqual({ ok: false, error: "reserved" });
  });
});

describe("getProfile", () => {
  it("returns undefined for a user without a handle", async () => {
    expect(await getProfile(ctx, "user-a")).toBeUndefined();
  });

  it("returns the user's profile", async () => {
    await setHandle(ctx, "user-a", "ada");

    expect(await getProfile(ctx, "user-a")).toEqual({
      userId: "user-a",
      handle: "ada",
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    });
  });
});

describe("suggestHandle", () => {
  it.each([
    ["ada.lovelace@example.com", "ada-lovelace"],
    ["Ada_L+recs@example.com", "ada-l-recs"],
    ["a@example.com", ""],
    ["admin@example.com", ""],
    [`${"x".repeat(40)}@example.com`, "x".repeat(30)],
  ])("suggests %j → %j", (email, expected) => {
    expect(suggestHandle(email)).toBe(expected);
  });
});
