import { describe, expect, it } from "vitest";
import { TIEBACK, curtainSpan, foldCount, paintCurtain } from "./curtain.ts";

describe("curtainSpan", () => {
  it("hangs full width from the rail", () => {
    expect(curtainSpan(0)).toEqual({ left: 0, right: 1 });
  });

  it("is gathered narrowest at the tieback", () => {
    expect(curtainSpan(TIEBACK).right).toBeCloseTo(0.38, 5);
    expect(curtainSpan(TIEBACK - 0.05).right).toBeGreaterThan(curtainSpan(TIEBACK).right);
  });

  it("puffs out just below the tieback", () => {
    expect(curtainSpan(TIEBACK + 0.03).right).toBeGreaterThan(curtainSpan(TIEBACK).right);
  });

  it("has swept off the side of the screen by the bottom", () => {
    expect(curtainSpan(1).right).toBeLessThan(0);
  });

  it("keeps the cloth at least as wide as the gather below the tieback", () => {
    for (const v of [0.6, 0.7, 0.8, 0.9, 1]) {
      const { left, right } = curtainSpan(v);
      expect(right - left).toBeGreaterThanOrEqual(0.38);
    }
  });
});

describe("foldCount", () => {
  it("keeps at least 3 folds on a narrow curtain", () => {
    expect(foldCount(24)).toBe(3);
  });

  it("adds a fold every 26px", () => {
    expect(foldCount(130)).toBe(5); // 130px / 26px
  });

  it("stops at 7 folds", () => {
    expect(foldCount(400)).toBe(7);
  });
});

describe("paintCurtain", () => {
  const { data, width, height } = paintCurtain(40, 100, 2);
  const alpha = (x: number, y: number) => data[(y * width + x) * 4 + 3];

  it("paints at device resolution", () => {
    expect([width, height]).toEqual([80, 200]); // 40 x 100 CSS px at 2x
  });

  it("covers the offstage edge and leaves the stage side clear at the tieback", () => {
    const y = Math.round(TIEBACK * height);
    expect(alpha(0, y)).toBe(255);
    expect(alpha(width - 1, y)).toBe(0);
  });

  it("leaves the bottom row clear, the cloth having left the screen", () => {
    for (let x = 0; x < width; x++) expect(alpha(x, height - 1)).toBe(0);
  });
});
