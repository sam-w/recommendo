import { describe, expect, it } from "vitest";
import {
  availabilityNotifications,
  availabilityReport,
  compareAvailability,
  isAvailabilityReport,
  parseAvailabilityCheck,
  type AvailabilityReport,
  type WatchedTitle,
} from "./availability-watch";
import { option } from "./testing";

const stan = { id: "stan", name: "Stan" };
const netflix = { id: "netflix", name: "Netflix" };
const binge = { id: "binge", name: "Binge" };

function watched(id: string, services: WatchedTitle["services"]): WatchedTitle {
  return { id, title: `Title ${id}`, kind: "tv", services };
}

function report(titles: WatchedTitle[], hiddenServices: string[] = []): AvailabilityReport {
  return { hiddenServices, titles };
}

describe("availabilityReport", () => {
  it("lists each title's free and subscription services, free first", () => {
    const items = [{ id: "a", title: "Silo", kind: "tv" as const, tmdbId: 1 }];
    const availability = {
      "tv:1": {
        free: [option("abc-iview", "ABC iview")],
        subscription: [option("stan", "Stan")],
        tmdbLink: null,
      },
    };

    expect(availabilityReport(items, availability, ["stan"])).toEqual({
      hiddenServices: ["stan"],
      titles: [
        {
          id: "a",
          title: "Silo",
          kind: "tv",
          services: [{ id: "abc-iview", name: "ABC iview" }, stan],
        },
      ],
    });
  });

  it("reports services as unknown when availability wasn't fetched", () => {
    const items = [
      { id: "a", title: "Silo", kind: "tv" as const, tmdbId: 1 },
      { id: "b", title: "Heat", kind: "movie" as const, tmdbId: 2 },
    ];

    expect(availabilityReport(items, { "tv:1": null }, []).titles).toEqual([
      { id: "a", title: "Silo", kind: "tv", services: null },
      { id: "b", title: "Heat", kind: "movie", services: null },
    ]);
  });

  it("leaves out items without a TMDB match", () => {
    const items = [{ id: "a", title: "Home video", kind: "tv" as const, tmdbId: null }];

    expect(availabilityReport(items, {}, []).titles).toEqual([]);
  });
});

describe("compareAvailability", () => {
  it("finds a title that streamed nowhere and now streams", () => {
    const { nowStreaming } = compareAvailability({ a: [] }, report([watched("a", [stan])]));

    expect(nowStreaming).toEqual([{ id: "a", title: "Title a", kind: "tv", services: ["Stan"] }]);
  });

  it("finds a title that was only on hidden services and now streams elsewhere too", () => {
    const { nowStreaming } = compareAvailability(
      { a: ["binge"] },
      report([watched("a", [binge, netflix])], ["binge"]),
    );

    expect(nowStreaming).toEqual([
      { id: "a", title: "Title a", kind: "tv", services: ["Netflix"] },
    ]);
  });

  it("ignores a title that streamed on a service that isn't hidden before", () => {
    const { nowStreaming } = compareAvailability(
      { a: ["stan"] },
      report([watched("a", [stan, netflix])]),
    );

    expect(nowStreaming).toEqual([]);
  });

  it("ignores a title whose only service was unhidden", () => {
    // Hidden last time, so it didn't show; unhiding it isn't the title starting to stream.
    const { nowStreaming } = compareAvailability({ a: ["binge"] }, report([watched("a", [binge])]));

    expect(nowStreaming).toEqual([]);
  });

  it("ignores a title that only gained hidden services", () => {
    const { nowStreaming } = compareAvailability(
      { a: [] },
      report([watched("a", [binge])], ["binge"]),
    );

    expect(nowStreaming).toEqual([]);
  });

  it("ignores titles not seen before, and everything on the first check", () => {
    expect(compareAvailability({}, report([watched("a", [stan])])).nowStreaming).toEqual([]);
    expect(compareAvailability(null, report([watched("a", [stan])])).nowStreaming).toEqual([]);
  });

  it("remembers each title's services, keeping the last known when they're unknown now", () => {
    const { services } = compareAvailability(
      { a: [], b: ["stan"], gone: ["netflix"] },
      report([watched("a", [stan, binge]), watched("b", null), watched("new", null)]),
    );

    expect(services).toEqual({ a: ["stan", "binge"], b: ["stan"] });
  });

  it("still notices a title once its services are known again", () => {
    const first = compareAvailability({ a: [] }, report([watched("a", null)]));
    const second = compareAvailability(first.services, report([watched("a", [stan])]));

    expect(second.nowStreaming).toHaveLength(1);
  });
});

describe("availabilityNotifications", () => {
  it("names the title and its services, linking to it on the right list", () => {
    expect(
      availabilityNotifications([
        { id: "a", title: "Silo", kind: "tv", services: ["Stan", "Netflix"] },
        { id: "b", title: "Heat", kind: "movie", services: ["Netflix"] },
      ]),
    ).toEqual([
      {
        title: "Silo is now on Stan and Netflix",
        body: "From your To consume list.",
        url: "/me#a",
        tag: "availability-a",
      },
      {
        title: "Heat is now on Netflix",
        body: "From your To consume list.",
        url: "/me?kind=movie#b",
        tag: "availability-b",
      },
    ]);
  });

  it("puts more than three titles in one notification", () => {
    const titles = ["A", "B", "C", "D"].map((title) => ({
      id: title,
      title,
      kind: "tv" as const,
      services: ["Stan"],
    }));

    expect(availabilityNotifications(titles)).toEqual([
      {
        title: "4 things on your To consume list are now streaming",
        body: "A, B, C and D",
        url: "/me",
        tag: "availability",
      },
    ]);
  });
});

describe("parseAvailabilityCheck", () => {
  it("reads a stored check", () => {
    const check = { services: { a: ["stan"], b: [] }, checkedAt: 1000 };

    expect(parseAvailabilityCheck(check)).toEqual(check);
  });

  it("rejects anything else", () => {
    expect(parseAvailabilityCheck(undefined)).toBeNull();
    expect(parseAvailabilityCheck({ services: {} })).toBeNull();
    expect(parseAvailabilityCheck({ services: { a: [1] }, checkedAt: 1000 })).toBeNull();
    expect(parseAvailabilityCheck({ services: null, checkedAt: 1000 })).toBeNull();
  });
});

describe("isAvailabilityReport", () => {
  it("accepts a report and rejects other values", () => {
    expect(isAvailabilityReport(report([]))).toBe(true);
    expect(isAvailabilityReport({ titles: [] })).toBe(false);
    expect(isAvailabilityReport(null)).toBe(false);
  });
});
