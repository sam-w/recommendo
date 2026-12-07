import { describe, expect, it } from "vitest";
import { bulbPositions } from "./bulbs.ts";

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
