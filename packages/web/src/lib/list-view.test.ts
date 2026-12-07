import { describe, expect, it } from "vitest";
import { groupItems, parseView, sortItems, viewHref, type ShowData } from "./list-view";

type TestItem = { id: string; tmdbId: number | null; firstAirDate: string | null };

const item = (id: string, tmdbId: number | null, firstAirDate: string | null = null): TestItem => ({
  id,
  tmdbId,
  firstAirDate,
});

const ids = (items: TestItem[]) => items.map((i) => i.id);

const summary = (groups: { key: string; label: string; items: TestItem[] }[]) =>
  groups.map((group) => `${group.label}: ${ids(group.items).join(", ")}`);

const status = (value: string) => ({ genres: [], status: value });

const noData: ShowData = { availability: {}, details: {} };

const option = (serviceId: string, name: string) => ({ serviceId, name, link: null });

describe("parseView", () => {
  it("reads sort and group", () => {
    expect(parseView(new URLSearchParams("sort=released&group=genre"))).toEqual({
      sort: "released",
      group: "genre",
    });
  });

  it("falls back to recently added, ungrouped, for missing or unknown values", () => {
    expect(parseView(new URLSearchParams("sort=rating&group=decade"))).toEqual({
      sort: "added",
      group: "none",
    });
    expect(parseView(new URLSearchParams())).toEqual({ sort: "added", group: "none" });
  });
});

describe("viewHref", () => {
  it("keeps other parameters and leaves defaults out", () => {
    const url = new URL("http://localhost/me?edit=abc&group=genre");

    expect(viewHref(url, { sort: "released" })).toBe("?edit=abc&group=genre&sort=released");
    expect(viewHref(url, { group: "none" })).toBe("?edit=abc");
  });

  it("links to the bare path when every choice is the default", () => {
    expect(viewHref(new URL("http://localhost/@test?sort=released"), { sort: "added" })).toBe(
      "/@test",
    );
  });
});

describe("sortItems", () => {
  const items = [
    item("silo", 1, "2023-05-04"),
    item("no-date", 2),
    item("chernobyl", 3, "2019-05-06"),
    item("murderbot", 4, "2025-05-15"),
    item("also-2019", 5, "2019-05-06"),
  ];

  it("keeps the given order for recently added", () => {
    expect(ids(sortItems(items, "added"))).toEqual([
      "silo",
      "no-date",
      "chernobyl",
      "murderbot",
      "also-2019",
    ]);
  });

  it("puts the newest release first, ties in the given order, and missing dates last", () => {
    expect(ids(sortItems(items, "released"))).toEqual([
      "murderbot",
      "silo",
      "chernobyl",
      "also-2019",
      "no-date",
    ]);
  });
});

describe("groupItems", () => {
  it("puts a show in a group for each service, free or subscription, by name", () => {
    const items = [item("chernobyl", 1), item("silo", 2), item("final-space", 3), item("x", 4)];
    const data: ShowData = {
      availability: {
        1: {
          free: [option("abc-iview", "ABC iview")],
          subscription: [option("netflix", "Netflix"), option("hbo-max", "HBO Max")],
          tmdbLink: null,
        },
        2: { free: [], subscription: [option("apple-tv", "Apple TV")], tmdbLink: null },
        3: { free: [], subscription: [], tmdbLink: null },
        4: null,
      },
      details: {},
    };

    expect(summary(groupItems(items, "service", data))).toEqual([
      "ABC iview: chernobyl",
      "Apple TV: silo",
      "HBO Max: chernobyl",
      "Netflix: chernobyl",
      "Not streaming in Australia: final-space",
      "Where to watch unknown: x",
    ]);
  });

  it("puts a show in a group for each genre, keeping the given order within groups", () => {
    const items = [item("ldr", 1), item("final-space", 2), item("no-genres", 3), item("x", 4)];
    const data: ShowData = {
      availability: {},
      details: {
        1: { genres: ["Animation", "Sci-Fi & Fantasy", "Comedy"], status: "Returning Series" },
        2: { genres: ["Comedy", "Animation"], status: "Canceled" },
        3: { genres: [], status: null },
      },
    };

    expect(summary(groupItems(items, "genre", data))).toEqual([
      "Animation: ldr, final-space",
      "Comedy: ldr, final-space",
      "Sci-Fi & Fantasy: ldr",
      "Genre unknown: no-genres, x",
    ]);
  });

  it("groups by status: ongoing, ended, cancelled, then unknown", () => {
    const items = [
      item("final-space", 1),
      item("chernobyl", 2),
      item("silo", 3),
      item("in-production", 4),
      item("planned", 5),
      item("pilot", 6),
      item("odd-status", 7),
      item("no-data", 8),
    ];
    const data: ShowData = {
      availability: {},
      details: {
        1: status("Canceled"),
        2: status("Ended"),
        3: status("Returning Series"),
        4: status("In Production"),
        5: status("Planned"),
        6: status("Pilot"),
        7: status("Rumoured"),
      },
    };

    expect(summary(groupItems(items, "status", data))).toEqual([
      "Ongoing: silo, in-production, planned, pilot",
      "Ended: chernobyl",
      "Cancelled: final-space",
      "Status unknown: odd-status, no-data",
    ]);
  });

  it("puts items without a TMDB id in the unknown group", () => {
    expect(summary(groupItems([item("typed-in", null)], "service", noData))).toEqual([
      "Where to watch unknown: typed-in",
    ]);
    expect(summary(groupItems([item("typed-in", null)], "genre", noData))).toEqual([
      "Genre unknown: typed-in",
    ]);
  });

  it("returns no groups for no items", () => {
    expect(groupItems([], "status", noData)).toEqual([]);
  });
});
