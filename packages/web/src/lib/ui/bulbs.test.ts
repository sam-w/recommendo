import { describe, expect, it } from "vitest";
import {
  bulbPositions,
  channelMask,
  lightLayer,
  outward,
  pullCorners,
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

  it("makes the count a multiple of the period by changing the longer side's gaps", () => {
    // 110 / 30 rounds to 4 gaps across and 1 down, 10 bulbs. 5 across is nearer 3.67 than 2 is.
    const bulbs = bulbPositions(110, 30, 30, 3);
    expect(bulbs).toHaveLength(12); // 2 x (5 across + 1 down)
    expect(bulbs[1]).toEqual({ x: 22, y: 0 }); // 110 / 5
  });

  it("changes the gaps down a tall box, where they're close to spacing either way", () => {
    // 340 / 28 rounds to 12 across and 4000 / 28 = 142.86 to 143 down: 155, not a multiple of 3.
    // 144 down is nearer 142.86 than 141 is.
    expect(bulbPositions(340, 4000, 28, 3)).toHaveLength(312); // 2 x (12 across + 144 down)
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

describe("lightLayer", () => {
  it("places one gradient per bulb, each sized to its glow and centred on the shifted bulb", () => {
    const bulbs = [
      { x: 0, y: 0 },
      { x: 40, y: 10 },
    ];
    const layer = lightLayer(bulbs, 20, "--spill", ({ x, y }) => ({ x: x + 5, y: y + 5 }));

    const gradient = "radial-gradient(circle 20px var(--interp,), var(--spill))";
    expect(layer).toEqual({
      image: `${gradient}, ${gradient}`,
      // Bulb plus 5 px shift, less the 20 px radius.
      position: "-15px -15px, 25px -5px",
      size: "40px 40px",
    });
  });

  it("paints nothing without bulbs", () => {
    expect(lightLayer([], 20, "--spill", (bulb) => bulb).image).toBe("none");
  });
});

/** The SVG inside a data-URL mask image. */
const decode = (mask: string) =>
  decodeURIComponent(mask.slice('url("data:image/svg+xml,'.length, -'")'.length));

describe("channelMask", () => {
  const channel = { width: 100, height: 60, outset: 10, channelWidth: 8 };

  it("cuts the channel between its outer and inner edges", () => {
    const svg = decode(channelMask({ ...channel, outerRadius: 6, innerRadius: 4 }));

    expect(svg).toContain('width="100" height="60"');
    expect(svg).toContain(
      `d="${roundedRectPath(10, 10, 80, 40, 6)}${roundedRectPath(18, 18, 64, 24, 4)}"`,
    );
  });

  it("covers everything but the channel when outside", () => {
    const svg = decode(channelMask({ ...channel, outerRadius: 6, innerRadius: 4, outside: true }));

    expect(svg).toContain('d="M0 0H100V60H0Z');
  });
});
