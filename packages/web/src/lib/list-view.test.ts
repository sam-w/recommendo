import { describe, expect, it } from "vitest";
import sadClown from "#lib/assets/sad-clown.svg";
import type { ContentKind } from "#lib/content.ts";
import type { Rating } from "#lib/rating.ts";
import {
  groupItems,
  groupingsFor,
  isComedy,
  isRecommendedPath,
  listHref,
  myListPath,
  parseView,
  publicListPath,
  sortItems,
  splitHidden,
  withoutServices,
  type ShowData,
} from "./list-view";

type TestItem = {
  id: string;
  kind: ContentKind;
  tmdbId: number | null;
  releaseDate: string | null;
  rating: Rating | null;
};

const item = (
  id: string,
  tmdbId: number | null,
  releaseDate: string | null = null,
  kind: ContentKind = "tv",
  rating: Rating | null = null,
): TestItem => ({ id, kind, tmdbId, releaseDate, rating });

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

/** The groupings offered for `kind` on Recommended or To consume. */
const values = (kind: ContentKind, recommended: boolean) =>
  groupingsFor(kind, recommended).map((grouping) => grouping.value);

/** The view at `path`, e.g. "/me?group=genre". */
const viewAt = (path: string) => parseView(new URL(path, "http://localhost"));

describe("parseView", () => {
  it("reads kind, sort and group", () => {
    expect(viewAt("/me?kind=movie&sort=released&group=genre")).toEqual({
      kind: "movie",
      sort: "released",
      group: "genre",
    });
  });

  it("falls back to TV, recently added, grouped by service, for missing or unknown values", () => {
    expect(viewAt("/me?kind=podcast&sort=rating&group=decade")).toEqual({
      kind: "tv",
      sort: "added",
      group: "service",
    });
    expect(viewAt("/me")).toEqual({
      kind: "tv",
      sort: "added",
      group: "service",
    });
  });

  it("groups movies by service when asked for status, which movies don't have", () => {
    expect(viewAt("/me?kind=movie&group=status")).toEqual({
      kind: "movie",
      sort: "added",
      group: "service",
    });
    expect(viewAt("/me?group=status").group).toBe("status");
  });

  it("groups by rating on Recommended lists only", () => {
    expect(viewAt("/me/recommended?group=rating").group).toBe("rating");
    expect(viewAt("/@ada?group=rating").group).toBe("rating");
    expect(viewAt("/me?group=rating").group).toBe("service");
    expect(viewAt("/@ada/to-consume?group=rating").group).toBe("service");
  });
});

describe("isRecommendedPath", () => {
  it("is true for the user's own and public Recommended lists", () => {
    expect(isRecommendedPath("/me/recommended")).toBe(true);
    expect(isRecommendedPath("/@ada")).toBe(true);
    expect(isRecommendedPath("/me")).toBe(false);
    expect(isRecommendedPath("/@ada/to-consume")).toBe(false);
  });
});

describe("groupingsFor", () => {
  it("offers status for TV only", () => {
    expect(values("tv", false)).toEqual(["none", "service", "genre", "status"]);
    expect(values("movie", false)).toEqual(["none", "service", "genre"]);
  });

  it("offers rating on Recommended only", () => {
    expect(values("tv", true)).toEqual(["none", "service", "genre", "status", "rating"]);
    expect(values("movie", true)).toEqual(["none", "service", "genre", "rating"]);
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

  it("keeps the kind, and leaves TV out as the default", () => {
    const url = new URL("http://localhost/@test?kind=movie&group=genre");

    expect(listHref(url, { sort: "released" })).toBe("/@test?kind=movie&sort=released&group=genre");
    expect(listHref(url, { kind: "tv" })).toBe("/@test?group=genre");
  });

  it("drops grouping by rating when linking to To consume", () => {
    const url = new URL("http://localhost/me/recommended?group=rating&sort=released");

    expect(listHref({ pathname: myListPath(false), search: url.search })).toBe("/me?sort=released");
  });

  it("drops grouping by status when switching to movies", () => {
    const url = new URL("http://localhost/me?group=status");

    expect(listHref(url, { kind: "movie" })).toBe("/me?kind=movie");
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
  it("puts each show in one service group, free or subscription, the one most shows share", () => {
    const items = [
      item("chernobyl", 1),
      item("silo", 2),
      item("bluey", 3),
      item("final-space", 4),
      item("x", 5),
    ];
    const data: ShowData = {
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

    // ABC iview and Netflix have two shows each, so chernobyl, on both, goes to ABC iview by name.
    expect(summary(groupItems(items, "service", data))).toEqual([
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

    expect(summary(groupItems(items, "service", { availability, details: {} }))).toEqual([
      "Binge: a, c",
    ]);
    expect(
      summary(
        groupItems(items, "service", {
          availability: withoutServices(availability, ["binge"]),
          details: {},
        }),
      ),
    ).toEqual(["Netflix: c", "Stan: a"]);
  });

  it("gives service groups the service's logo, and not streaming the sad clown", () => {
    const items = [item("chernobyl", 1), item("final-space", 2)];
    const data: ShowData = {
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
    const data: ShowData = {
      availability: {},
      details: { "tv:1": status("Canceled"), "tv:2": status("Returning Series") },
    };

    expect(groupItems(items, "status", data).map((group) => [group.label, group.icon])).toEqual([
      ["Ongoing", null],
      ["Cancelled", sadClown],
    ]);
  });

  it("puts each show in one genre group, leaving out basic genres when it has others", () => {
    const items = [
      item("ldr", 1),
      item("final-space", 2),
      item("silo", 3),
      item("no-genres", 4),
      item("x", 5),
    ];
    const data: ShowData = {
      availability: {},
      details: {
        "tv:1": { genres: ["Animation", "Sci-Fi & Fantasy", "Comedy"], status: "Returning Series" },
        "tv:2": { genres: ["Comedy", "Animation"], status: "Canceled" },
        "tv:3": { genres: ["Drama", "Sci-Fi & Fantasy"], status: "Returning Series" },
        "tv:4": { genres: [], status: null },
      },
    };

    expect(summary(groupItems(items, "genre", data))).toEqual([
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
    const data: ShowData = {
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

  it("keeps a series and a movie with the same TMDB id apart", () => {
    const items = [item("chernobyl", 1), item("the-movie", 1, null, "movie")];
    const data: ShowData = {
      availability: {
        "tv:1": { free: [], subscription: [option("binge", "Binge")], tmdbLink: null },
        "movie:1": { free: [], subscription: [option("netflix", "Netflix")], tmdbLink: null },
      },
      details: {},
    };

    expect(summary(groupItems(items, "service", data))).toEqual([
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

    expect(summary(groupItems(items, "rating", noData))).toEqual([
      "God-tier: severance, shogun",
      "Close to Perfection: andor",
      "Premium-quality Entertainment: silo",
      "Unrated: home-movie",
    ]);
  });

  it("names each rating group's tier, for its stars", () => {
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

describe("withoutServices", () => {
  const where = {
    free: [option("abc-iview", "ABC iview")],
    subscription: [option("binge", "Binge"), option("stan", "Stan")],
    tmdbLink: null,
  };

  it("drops hidden services from free and subscription", () => {
    expect(withoutServices({ "tv:1": where, "tv:2": null }, ["binge", "abc-iview"])).toEqual({
      "tv:1": { free: [], subscription: [option("stan", "Stan")], tmdbLink: null },
      "tv:2": null,
    });
  });

  it("returns availability unchanged when nothing is hidden", () => {
    const availability = { "tv:1": where };

    expect(withoutServices(availability, [])).toBe(availability);
  });
});

describe("splitHidden", () => {
  const binge = option("binge", "Binge");
  const stan = option("stan", "Stan");
  const netflix = option("netflix", "Netflix");
  const availability = {
    "tv:1": { free: [], subscription: [binge], tmdbLink: null },
    "tv:2": { free: [], subscription: [binge, netflix], tmdbLink: null },
    "tv:3": { free: [], subscription: [], tmdbLink: null },
    "tv:5": { free: [stan], subscription: [binge], tmdbLink: null },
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
