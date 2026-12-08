import { describe, expect, it } from "vitest";
import {
  bulbPositions,
  bulbsIn,
  lightBands,
  outward,
  pullCorners,
  randomWait,
  roundedRectPath,
} from "./bulbs.ts";

describe("bulbPositions", () => {
  it("puts one bulb on each corner and spaces the rest evenly, clockwise", () => {
    expect(bulbPositions(100, 50, 50)).toEqual([
      { x: 0, y: 0 },
      { x: 50, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 50 },
      { x: 50, y: 50 },
      { x: 0, y: 50 },
    ]);
  });

  it("rounds to whole gaps, so spacing stretches or shrinks to fit", () => {
    const bulbs = bulbPositions(110, 30, 30);
    // 110 / 30 rounds to 4 gaps of 27.5 across; 30 / 30 is 1 gap down.
    expect(bulbs.slice(0, 5)).toEqual([
      { x: 0, y: 0 },
      { x: 27.5, y: 0 },
      { x: 55, y: 0 },
      { x: 82.5, y: 0 },
      { x: 110, y: 0 },
    ]);
    expect(bulbs).toHaveLength(10); // 2 x (4 across + 1 down)
  });

  it("returns no bulbs until the box has a size", () => {
    expect(bulbPositions(0, 0, 24)).toEqual([]);
  });
});

describe("outward", () => {
  it("points edge bulbs straight out and corner bulbs out diagonally", () => {
    expect(outward({ x: 50, y: 0 }, 100, 50)).toEqual({ x: 0, y: -1 });
    expect(outward({ x: 100, y: 25 }, 100, 50)).toEqual({ x: 1, y: 0 });
    expect(outward({ x: 0, y: 50 }, 100, 50)).toEqual({ x: -1, y: 1 });
  });

  it("treats a position a rounding error short of the far edge as on it", () => {
    expect(outward({ x: 99.99999, y: 50 }, 100, 50)).toEqual({ x: 1, y: 1 });
  });
});

describe("randomWait", () => {
  it("waits longer for higher draws, with the mean at 1 - 1/e", () => {
    expect(randomWait(5000, () => 0.5)).toBeCloseTo(3465.74, 2); // 5000ms x ln 2
    expect(randomWait(5000, () => 0.6321205588285577)).toBeCloseTo(5000, 6); // 1 - 1/e
  });
});

describe("lightBands", () => {
  it("covers each edge out to `reach` either side, leaving the middle out", () => {
    expect(lightBands(200, 100, 30)).toEqual([
      { x: -30, y: -30, width: 260, height: 60 },
      { x: -30, y: 70, width: 260, height: 60 },
      { x: -30, y: 30, width: 60, height: 40 },
      { x: 170, y: 30, width: 60, height: 40 },
    ]);
  });

  it("splits a short rectangle into top and bottom bands that meet halfway", () => {
    expect(lightBands(200, 40, 30)).toEqual([
      { x: -30, y: -30, width: 260, height: 50 },
      { x: -30, y: 20, width: 260, height: 50 },
    ]);
  });
});

describe("bulbsIn", () => {
  it("keeps the bulbs whose light overlaps the band", () => {
    const band = { x: -30, y: 30, width: 60, height: 40 };
    const bulbs = [
      { x: 0, y: 0 }, // its light ends at the band's top edge
      { x: 0, y: 10 },
      { x: 0, y: 50 },
      { x: 100, y: 50 }, // its light starts 40px right of the band
    ];
    expect(bulbsIn(bulbs, band, 30)).toEqual([
      { x: 0, y: 10 },
      { x: 0, y: 50 },
    ]);
  });
});

describe("roundedRectPath", () => {
  it("rounds each corner with a quarter arc", () => {
    expect(roundedRectPath(10, 20, 100, 50, 5)).toBe(
      "M15 20H105A5 5 0 0 1 110 25V65A5 5 0 0 1 105 70H15A5 5 0 0 1 10 65V25A5 5 0 0 1 15 20Z",
    );
  });

  it("shrinks the radius to fit a small rectangle", () => {
    // 20 tall allows a radius of at most 10.
    expect(roundedRectPath(0, 0, 40, 20, 15)).toBe(
      "M10 0H30A10 10 0 0 1 40 10V10A10 10 0 0 1 30 20H10A10 10 0 0 1 0 10V10A10 10 0 0 1 10 0Z",
    );
  });
});

describe("pullCorners", () => {
  it("moves only the corner bulbs inward, on both axes", () => {
    expect(pullCorners(bulbPositions(100, 50, 50), 100, 50, 3)).toEqual([
      { x: 3, y: 3 },
      { x: 50, y: 0 },
      { x: 97, y: 3 },
      { x: 97, y: 47 },
      { x: 50, y: 50 },
      { x: 3, y: 47 },
    ]);
  });
});
