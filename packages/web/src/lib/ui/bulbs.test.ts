import { describe, expect, it } from "vitest";
import { bulbPositions, outward, pickFlickers, pullCorners, roundedRectPath } from "./bulbs.ts";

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

describe("pickFlickers", () => {
  /** A stand-in for Math.random that returns `values` in turn. */
  const sequence = (...values: number[]) => {
    let next = 0;
    return () => values[next++];
  };

  it("picks the expected number per tick, rounding by chance, and which bulbs at random", () => {
    // 100 bulbs x 100ms / 10000ms = 1 expected; 1 + 0.5 rounds down to 1.
    expect(pickFlickers(100, 100, 10_000, sequence(0.5, 0.25))).toEqual([25]);
    // 250 bulbs x 100ms / 10000ms = 2.5 expected; 2.5 + 0.6 rounds down to 3.
    expect(pickFlickers(250, 100, 10_000, sequence(0.6, 0, 0.5, 0.999))).toEqual([0, 125, 249]);
    // 2.5 + 0.4 rounds down to 2.
    expect(pickFlickers(250, 100, 10_000, sequence(0.4, 0.1, 0.2))).toEqual([25, 50]);
  });

  it("picks none when there are no bulbs", () => {
    expect(pickFlickers(0, 100, 10_000, sequence(0.99))).toEqual([]);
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
