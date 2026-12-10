import { describe, expect, it } from "vitest";
import sadClown from "#lib/assets/sad-clown.svg";
import {
  assignToLargest,
  genreCandidates,
  groupItems,
  isComedy,
  type Candidate,
  type Group,
  type ContentData,
} from "./grouping";
import { withoutServices } from "./streaming";
import { ids, item, option, type TestItem } from "./testing";

const candidate = (label: string, key = label.toLowerCase(), icon?: string | null): Candidate => ({
  key,
  label,
  icon,
});

const netflix = candidate("Netflix");
const stan = candidate("Stan");
const binge = candidate("Binge");

const entry = (name: string, ...candidates: Candidate[]) => ({ item: name, candidates });

const summary = (groups: Group<string>[]) =>
  groups.map((group) => `${group.label}: ${group.items.join(", ")}`);

describe("genreCandidates", () => {
  it("drops basic genres when the title has others", () => {
    expect(genreCandidates(["Drama", "Sci-Fi & Fantasy"])).toEqual(["Sci-Fi & Fantasy"]);
    expect(genreCandidates(["Animation", "Reality", "Mystery"])).toEqual(["Mystery"]);
  });

  it("drops movies' basic genres too", () => {
    expect(genreCandidates(["Action", "Adventure", "Thriller"])).toEqual(["Thriller"]);
  });

  it("keeps a basic genre that is the only one", () => {
    expect(genreCandidates(["Drama"])).toEqual(["Drama"]);
    expect(genreCandidates(["Action & Adventure"])).toEqual(["Action & Adventure"]);
    expect(genreCandidates(["Reality"])).toEqual(["Reality"]);
  });

  it("keeps every genre when they are all basic", () => {
    expect(genreCandidates(["Drama", "Reality"])).toEqual(["Drama", "Reality"]);
  });

  it("treats Comedy as basic", () => {
    expect(genreCandidates(["Comedy", "Crime"])).toEqual(["Crime"]);
    expect(genreCandidates(["Comedy"])).toEqual(["Comedy"]);
  });

  it("keeps every genre, in the given order, when none are basic", () => {
    expect(genreCandidates(["Mystery", "Crime"])).toEqual(["Mystery", "Crime"]);
  });

  it("returns no genres for none", () => {
    expect(genreCandidates([])).toEqual([]);
  });
});

describe("assignToLargest", () => {
  it("puts an entry with one candidate in that group", () => {
    expect(summary(assignToLargest([entry("silo", netflix)]))).toEqual(["Netflix: silo"]);
  });

  it("puts an entry in the candidate group more entries share", () => {
    const entries = [entry("a", netflix, stan), entry("b", stan), entry("c", stan)];

    expect(summary(assignToLargest(entries))).toEqual(["Stan: a, b, c"]);
  });

  it("breaks ties by label, not by key or candidate order", () => {
    const entries = [entry("a", candidate("Stan", "k1"), candidate("Binge", "k2"))];

    expect(summary(assignToLargest(entries))).toEqual(["Binge: a"]);
  });

  it("counts every entry's candidates, including entries that end up in another group", () => {
    // Binge: x, p, q (3). Stan: x, r (2). Netflix: p, q, s, t (4).
    const entries = [
      entry("x", binge, stan),
      entry("p", binge, netflix),
      entry("q", binge, netflix),
      entry("r", stan),
      entry("s", netflix),
      entry("t", netflix),
    ];

    expect(summary(assignToLargest(entries))).toEqual([
      "Binge: x",
      "Netflix: p, q, s, t",
      "Stan: r",
    ]);
  });

  it("puts each entry in exactly one group", () => {
    const entries = [
      entry("a", binge, stan, netflix),
      entry("b", stan, netflix),
      entry("c", netflix),
      entry("d", binge),
      entry("e", stan, binge),
    ];

    const items = assignToLargest(entries).flatMap((group) => group.items);

    expect(items.toSorted()).toEqual(["a", "b", "c", "d", "e"]);
  });

  it("keeps the given order of items within a group, and orders groups as first met", () => {
    const entries = [entry("a", stan), entry("b", netflix), entry("c", stan)];

    expect(summary(assignToLargest(entries))).toEqual(["Stan: a, c", "Netflix: b"]);
  });

  it("gives a group its candidate's icon, or null without one", () => {
    const entries = [
      entry("a", candidate("Netflix", "netflix", "https://logos.example/netflix.png")),
      entry("b", candidate("Drama")),
    ];

    expect(assignToLargest(entries).map((group) => group.icon)).toEqual([
      "https://logos.example/netflix.png",
      null,
    ]);
  });

  it("leaves out entries without candidates", () => {
    expect(summary(assignToLargest([entry("a"), entry("b", stan)]))).toEqual(["Stan: b"]);
  });

  it("returns no groups for no entries", () => {
    expect(assignToLargest([])).toEqual([]);
  });
});

const listed = (groups: { key: string; label: string; items: TestItem[] }[]) =>
  groups.map((group) => `${group.label}: ${ids(group.items).join(", ")}`);

const status = (value: string) => ({ genres: [], status: value });

const noData: ContentData = { availability: {}, details: {} };

describe("groupItems", () => {
  it("puts each title in one service group, free or subscription, the one most titles share", () => {
    const items = [
      item("chernobyl", 1),
      item("silo", 2),
      item("bluey", 3),
      item("final-space", 4),
      item("x", 5),
    ];
    const data: ContentData = {
      availability: {
        "tv:1": {
          free: [option("abc-iview", "ABC iview")],
          subscription: [option("netflix", "Netflix"), option("hbo-max", "HBO Max")],
          tmdbLink: null,
        },
        "tv:2": {
          free: [],
          subscription: [option("apple-tv", "Apple TV"), option("netflix", "Netflix")],
          tmdbLink: null,
        },
        "tv:3": { free: [option("abc-iview", "ABC iview")], subscription: [], tmdbLink: null },
        "tv:4": { free: [], subscription: [], tmdbLink: null },
        "tv:5": null,
      },
      details: {},
    };

    // ABC iview and Netflix have two titles each, so chernobyl, on both, goes to ABC iview by name.
    expect(listed(groupItems(items, "service", data))).toEqual([
      "ABC iview: chernobyl, bluey",
      "Netflix: silo",
      "Not streaming in Australia: final-space",
      "Where to watch unknown: x",
    ]);
  });

  it("leaves hidden services out of the choice of group", () => {
    const items = [item("a", 1), item("c", 2)];
    const availability = {
      "tv:1": {
        free: [],
        subscription: [option("binge", "Binge"), option("stan", "Stan")],
        tmdbLink: null,
      },
      "tv:2": {
        free: [],
        subscription: [option("binge", "Binge"), option("netflix", "Netflix")],
        tmdbLink: null,
      },
    };

    expect(listed(groupItems(items, "service", { availability, details: {} }))).toEqual([
      "Binge: a, c",
    ]);
    expect(
      listed(
        groupItems(items, "service", {
          availability: withoutServices(availability, ["binge"]),
          details: {},
        }),
      ),
    ).toEqual(["Netflix: c", "Stan: a"]);
  });

  it("gives service groups the service's logo, and not streaming the sad clown", () => {
    const items = [item("chernobyl", 1), item("final-space", 2)];
    const data: ContentData = {
      availability: {
        "tv:1": {
          free: [],
          subscription: [option("netflix", "Netflix", "https://logos.example/netflix.png")],
          tmdbLink: null,
        },
        "tv:2": { free: [], subscription: [], tmdbLink: null },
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
    const data: ContentData = {
      availability: {},
      details: { "tv:1": status("Canceled"), "tv:2": status("Returning Series") },
    };

    expect(groupItems(items, "status", data).map((group) => [group.label, group.icon])).toEqual([
      ["Ongoing", null],
      ["Cancelled", sadClown],
    ]);
  });

  it("puts each title in one genre group, leaving out basic genres when it has others", () => {
    const items = [
      item("ldr", 1),
      item("final-space", 2),
      item("silo", 3),
      item("no-genres", 4),
      item("x", 5),
    ];
    const data: ContentData = {
      availability: {},
      details: {
        "tv:1": { genres: ["Animation", "Sci-Fi & Fantasy", "Comedy"], status: "Returning Series" },
        "tv:2": { genres: ["Comedy", "Animation"], status: "Canceled" },
        "tv:3": { genres: ["Drama", "Sci-Fi & Fantasy"], status: "Returning Series" },
        "tv:4": { genres: [], status: null },
      },
    };

    expect(listed(groupItems(items, "genre", data))).toEqual([
      "Animation: final-space",
      "Sci-Fi & Fantasy: ldr, silo",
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
    const data: ContentData = {
      availability: {},
      details: {
        "tv:1": status("Canceled"),
        "tv:2": status("Ended"),
        "tv:3": status("Returning Series"),
        "tv:4": status("In Production"),
        "tv:5": status("Planned"),
        "tv:6": status("Pilot"),
        "tv:7": status("Rumoured"),
      },
    };

    expect(listed(groupItems(items, "status", data))).toEqual([
      "Ongoing: silo, in-production, planned, pilot",
      "Ended: chernobyl",
      "Cancelled: final-space",
      "Status unknown: odd-status, no-data",
    ]);
  });

  it("puts items without a TMDB id in the unknown group", () => {
    expect(listed(groupItems([item("typed-in", null)], "service", noData))).toEqual([
      "Where to watch unknown: typed-in",
    ]);
    expect(listed(groupItems([item("typed-in", null)], "genre", noData))).toEqual([
      "Genre unknown: typed-in",
    ]);
  });

  it("keeps a series and a movie with the same TMDB id apart", () => {
    const items = [item("chernobyl", 1), item("the-movie", 1, null, "movie")];
    const data: ContentData = {
      availability: {
        "tv:1": { free: [], subscription: [option("binge", "Binge")], tmdbLink: null },
        "movie:1": { free: [], subscription: [option("netflix", "Netflix")], tmdbLink: null },
      },
      details: {},
    };

    expect(listed(groupItems(items, "service", data))).toEqual([
      "Binge: chernobyl",
      "Netflix: the-movie",
    ]);
  });

  it("groups by rating, best first, then unrated, whether or not TMDB matched", () => {
    const items = [
      item("silo", 1, null, "tv", 3),
      item("home-movie", null),
      item("severance", 2, null, "tv", 1),
      item("shogun", 3, null, "tv", 1),
      item("andor", 4, null, "tv", 2),
    ];

    expect(listed(groupItems(items, "rating", noData))).toEqual([
      "God-tier: severance, shogun",
      "Close to Perfection: andor",
      "Premium-quality Entertainment: silo",
      "Unrated: home-movie",
    ]);
  });

  it("names each rating group's tier, for its hearts", () => {
    const items = [item("severance", 1, null, "tv", 1), item("silo", 2)];

    expect(groupItems(items, "rating", noData).map((group) => group.rating)).toEqual([
      1,
      undefined,
    ]);
  });

  it("returns no groups for no items", () => {
    expect(groupItems([], "status", noData)).toEqual([]);
  });
});

describe("group serviceId", () => {
  it("names a service group's service", () => {
    const [group] = groupItems([item("a", 1)], "service", {
      ...noData,
      availability: {
        "tv:1": { free: [], subscription: [option("binge", "Binge")], tmdbLink: null },
      },
    });

    expect(group?.serviceId).toBe("binge");
    const [notStreaming] = groupItems([item("a", 1)], "service", {
      ...noData,
      availability: { "tv:1": { free: [], subscription: [], tmdbLink: null } },
    });
    expect(notStreaming?.serviceId).toBeUndefined();
  });
});

describe("isComedy", () => {
  it("is true for content with Comedy among its genres", () => {
    expect(isComedy({ genres: ["Comedy"], status: null })).toBe(true);
    expect(isComedy({ genres: ["Sci-Fi & Fantasy", "Comedy"], status: null })).toBe(true);
  });

  it("is false without Comedy, or without details", () => {
    expect(isComedy({ genres: ["Drama", "Romance"], status: null })).toBe(false);
    expect(isComedy({ genres: [], status: null })).toBe(false);
    expect(isComedy(null)).toBe(false);
    expect(isComedy(undefined)).toBe(false);
  });
});
