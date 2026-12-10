import { describe, expect, it } from "vitest";
import type { ContentKind } from "#lib/content.ts";
import {
  groupingsFor,
  isRecommendedPath,
  listHref,
  myListPath,
  parseView,
  publicListPath,
  sortItems,
} from "./list-view";
import { ids, item } from "./testing";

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
