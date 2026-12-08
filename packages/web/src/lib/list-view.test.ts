import { describe, expect, it } from "vitest";
import sadClown from "#lib/assets/sad-clown.svg";
import {
  groupItems,
  groupServiceId,
  listHref,
  myListPath,
  parseView,
  publicListPath,
  sortItems,
  splitHidden,
  withoutServices,
  type ShowData,
} from "./list-view";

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

const option = (serviceId: string, name: string, logoUrl: string | null = null) => ({
  serviceId,
  name,
  link: null,
  logoUrl,
});

describe("parseView", () => {
  it("reads sort and group", () => {
    expect(parseView(new URLSearchParams("sort=released&group=genre"))).toEqual({
      sort: "released",
      group: "genre",
    });
  });

  it("falls back to recently added, grouped by service, for missing or unknown values", () => {
    expect(parseView(new URLSearchParams("sort=rating&group=decade"))).toEqual({
      sort: "added",
      group: "service",
    });
    expect(parseView(new URLSearchParams())).toEqual({ sort: "added", group: "service" });
  });
});

describe("listHref", () => {
  it("keeps the view and open edit form, applies the change and leaves defaults out", () => {
    const url = new URL("http://localhost/me?edit=abc&group=genre");

    expect(listHref(url, { sort: "released" })).toBe("/me?sort=released&group=genre&edit=abc");
    expect(listHref(url, { group: "service" })).toBe("/me?edit=abc");
    expect(listHref(url, { group: "none" })).toBe("/me?group=none&edit=abc");
  });

  it("opens and closes the edit form", () => {
    const url = new URL("http://localhost/me?group=genre&edit=abc");

    expect(listHref(url, { edit: "xyz" })).toBe("/me?group=genre&edit=xyz");
    expect(listHref(url, { edit: null })).toBe("/me?group=genre");
  });

  it("leaves out other parameters, such as a form action's", () => {
    expect(
      listHref(new URL("http://localhost/me?/update&sort=released&edit=abc"), { edit: null }),
    ).toBe("/me?sort=released");
  });

  it("links to the bare path when every choice is the default", () => {
    expect(listHref(new URL("http://localhost/@test?sort=released"), { sort: "added" })).toBe(
      "/@test",
    );
  });
});

describe("list paths", () => {
  it("puts To consume at /me and Recommended at /me/recommended", () => {
    expect(myListPath(false)).toBe("/me");
    expect(myListPath(true)).toBe("/me/recommended");
  });

  it("puts Recommended at /@handle and To consume at /@handle/to-consume", () => {
    expect(publicListPath("ada", true)).toBe("/@ada");
    expect(publicListPath("ada", false)).toBe("/@ada/to-consume");
  });

  it("carry the view across to the other list with listHref", () => {
    const url = new URL("http://localhost/me?group=genre&edit=abc");

    expect(listHref({ pathname: myListPath(true), search: url.search }, { edit: null })).toBe(
      "/me/recommended?group=genre",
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

  it("gives service groups the service's logo, and not streaming the sad clown", () => {
    const items = [item("chernobyl", 1), item("final-space", 2)];
    const data: ShowData = {
      availability: {
        1: {
          free: [],
          subscription: [option("netflix", "Netflix", "https://logos.example/netflix.png")],
          tmdbLink: null,
        },
        2: { free: [], subscription: [], tmdbLink: null },
      },
      details: {},
    };

    expect(groupItems(items, "service", data).map((group) => group.icon)).toEqual([
      "https://logos.example/netflix.png",
      sadClown,
    ]);
  });

  it("gives the cancelled group the sad clown, and other status groups none", () => {
    const items = [item("firefly", 1), item("silo", 2)];
    const data: ShowData = {
      availability: {},
      details: { 1: status("Canceled"), 2: status("Returning Series") },
    };

    expect(groupItems(items, "status", data).map((group) => [group.label, group.icon])).toEqual([
      ["Ongoing", null],
      ["Cancelled", sadClown],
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

describe("withoutServices", () => {
  const where = {
    free: [option("abc-iview", "ABC iview")],
    subscription: [option("binge", "Binge"), option("stan", "Stan")],
    tmdbLink: null,
  };

  it("drops hidden services from free and subscription", () => {
    expect(withoutServices({ 1: where, 2: null }, ["binge", "abc-iview"])).toEqual({
      1: { free: [], subscription: [option("stan", "Stan")], tmdbLink: null },
      2: null,
    });
  });

  it("returns availability unchanged when nothing is hidden", () => {
    const availability = { 1: where };

    expect(withoutServices(availability, [])).toBe(availability);
  });
});

describe("splitHidden", () => {
  const binge = option("binge", "Binge");
  const stan = option("stan", "Stan");
  const netflix = option("netflix", "Netflix");
  const availability = {
    1: { free: [], subscription: [binge], tmdbLink: null },
    2: { free: [], subscription: [binge, netflix], tmdbLink: null },
    3: { free: [], subscription: [], tmdbLink: null },
    5: { free: [stan], subscription: [binge], tmdbLink: null },
  };

  it("hides items only on hidden services and names the services that hid them", () => {
    const items = [item("binge-only", 1), item("also-netflix", 2), item("stan-and-binge", 5)];

    const split = splitHidden(items, availability, ["binge", "stan"]);

    expect(ids(split.visible)).toEqual(["also-netflix"]);
    expect(ids(split.hidden)).toEqual(["binge-only", "stan-and-binge"]);
    expect(split.services).toEqual(["Binge", "Stan"]);
  });

  it("shows items not streaming, with unknown availability or without a TMDB id", () => {
    const items = [item("not-streaming", 3), item("unknown", 4), item("no-tmdb", null)];

    const split = splitHidden(items, availability, ["binge"]);

    expect(ids(split.visible)).toEqual(["not-streaming", "unknown", "no-tmdb"]);
    expect(split.hidden).toEqual([]);
    expect(split.services).toEqual([]);
  });
});

describe("groupServiceId", () => {
  it("reads the service from a service group's key", () => {
    const [group] = groupItems([item("a", 1)], "service", {
      ...noData,
      availability: { 1: { free: [], subscription: [option("binge", "Binge")], tmdbLink: null } },
    });

    expect(groupServiceId(group?.key ?? "")).toBe("binge");
    expect(groupServiceId("not-streaming")).toBeNull();
    expect(groupServiceId("genre:Drama")).toBeNull();
  });
});
