import { describe, expect, it } from "vitest";
import { bulbPositions, flickerTiming, outward } from "./bulbs.ts";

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

describe("flickerTiming", () => {
  it("flickers every 8 to 12 seconds, starting somewhere within the period", () => {
    for (let index = 0; index < 200; index++) {
      const { period, phase } = flickerTiming(42, index);
      expect(period).toBeGreaterThanOrEqual(8);
      expect(period).toBeLessThan(12);
      expect(phase).toBeGreaterThanOrEqual(0);
      expect(phase).toBeLessThan(period);
    }
  });

  it("gives the same timing for the same seed and bulb", () => {
    expect(flickerTiming(7, 3)).toEqual(flickerTiming(7, 3));
  });

  it("varies between bulbs and between seeds", () => {
    const periods = new Set(
      Array.from({ length: 20 }, (_, index) => flickerTiming(7, index).period),
    );
    expect(periods.size).toBe(20);
    expect(flickerTiming(7, 3)).not.toEqual(flickerTiming(8, 3));
  });
});
