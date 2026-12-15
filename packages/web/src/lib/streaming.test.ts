import { describe, expect, it } from "vitest";
import { listNames, splitHidden, withoutServices } from "./streaming";
import { ids, item, option } from "./testing";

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

describe("listNames", () => {
  it("joins names with commas and a final and", () => {
    expect(listNames([])).toBe("");
    expect(listNames(["Binge"])).toBe("Binge");
    expect(listNames(["Binge", "Stan"])).toBe("Binge and Stan");
    expect(listNames(["Binge", "Stan", "Netflix"])).toBe("Binge, Stan and Netflix");
  });
});
