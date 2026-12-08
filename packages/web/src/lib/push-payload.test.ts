import { describe, expect, it } from "vitest";
import { parsePushPayload, sitePath } from "./push-payload";

describe("parsePushPayload", () => {
  it("reads our payload", () => {
    expect(parsePushPayload({ title: "Hi", body: "There", url: "/me/recommended" })).toEqual({
      title: "Hi",
      body: "There",
      url: "/me/recommended",
    });
  });

  it("is null for anything else", () => {
    expect(parsePushPayload(undefined)).toBeNull();
    expect(parsePushPayload("text")).toBeNull();
    expect(parsePushPayload({ title: "Hi", url: "/me" })).toBeNull();
  });

  it("only opens paths on this site", () => {
    expect(parsePushPayload({ title: "Hi", body: "There", url: "https://example.com" })?.url).toBe(
      "/me",
    );
  });
});

describe("sitePath", () => {
  it("keeps a path on this site", () => {
    expect(sitePath("/settings")).toBe("/settings");
  });

  it("falls back to the user's list for other sites and non-strings", () => {
    expect(sitePath("//example.com/x")).toBe("/me");
    expect(sitePath("https://example.com/x")).toBe("/me");
    expect(sitePath(42)).toBe("/me");
  });
});
