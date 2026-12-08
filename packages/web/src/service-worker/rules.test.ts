import { describe, expect, it } from "vitest";
import { cacheKey, dataType, otherList, ownListRequest, rootPath } from "./rules";

const url = (path: string) => new URL(path, "https://recommend-o.vercel.app");

describe("ownListRequest", () => {
  it("recognises both own lists, as pages and as data", () => {
    expect(ownListRequest(url("/me"))).toEqual({ list: "/me", kind: "page", store: true });
    expect(ownListRequest(url("/me/recommended/__data.json"))).toEqual({
      list: "/me/recommended",
      kind: "data",
      store: true,
    });
  });

  it("ignores other pages, including someone else's lists", () => {
    expect(ownListRequest(url("/"))).toBeNull();
    expect(ownListRequest(url("/settings"))).toBeNull();
    expect(ownListRequest(url("/@sam"))).toBeNull();
    expect(ownListRequest(url("/@sam/to-consume/__data.json"))).toBeNull();
    expect(ownListRequest(url("/me/export"))).toBeNull();
    expect(ownListRequest(url("/__data.json"))).toBeNull();
  });

  it("stores data whatever its view query, but not while editing", () => {
    expect(
      ownListRequest(url("/me/__data.json?x-sveltekit-invalidated=01&group=genre"))?.store,
    ).toBe(true);
    expect(ownListRequest(url("/me/__data.json?edit=abc"))?.store).toBe(false);
  });

  it("stores pages only without a query, but still recognises them for reading", () => {
    expect(ownListRequest(url("/me?sort=released"))).toEqual({
      list: "/me",
      kind: "page",
      store: false,
    });
  });
});

describe("cacheKey", () => {
  it("is one key per list and kind", () => {
    expect(cacheKey("/me", "page")).toBe("/me");
    expect(cacheKey("/me", "data")).toBe("/me/__data.json");
    expect(cacheKey("/me/recommended", "data")).toBe("/me/recommended/__data.json");
  });
});

describe("otherList", () => {
  it("pairs To consume with Recommended", () => {
    expect(otherList("/me")).toBe("/me/recommended");
    expect(otherList("/me/recommended")).toBe("/me");
  });
});

describe("dataType", () => {
  it("reads the type of a plain or streamed body", () => {
    expect(dataType('{"type":"data","nodes":[]}')).toBe("data");
    expect(dataType('{"type":"data","nodes":[]}\n{"type":"chunk","id":1}\n')).toBe("data");
  });

  it("reports a signed-out redirect", () => {
    expect(dataType('{"type":"redirect","location":"/"}')).toBe("redirect");
  });

  it("is null for anything unreadable", () => {
    expect(dataType("")).toBeNull();
    expect(dataType("<!doctype html>")).toBeNull();
    expect(dataType('{"nodes":[]}')).toBeNull();
  });
});

describe("rootPath", () => {
  it("adds the leading slash manifest paths lack", () => {
    expect(rootPath("_app/immutable/entry/app.js")).toBe("/_app/immutable/entry/app.js");
    expect(rootPath("/robots.txt")).toBe("/robots.txt");
  });
});
