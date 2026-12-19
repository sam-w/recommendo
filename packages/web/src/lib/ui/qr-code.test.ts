import { encode } from "uqr";
import { describe, expect, it } from "vitest";
import { qrDrawing } from "./qr-code.ts";

const URL = "https://recommend-o.vercel.app/@sam";

/** The modules a path from `qrDrawing` fills, read back into rows. */
function filled(path: string, size: number): boolean[][] {
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false));
  for (const [, x, y, width] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\3z/g)) {
    for (let i = 0; i < Number(width); i++) grid[Number(y)][Number(x) + i] = true;
  }
  return grid;
}

/** Every module of a `size`-wide code, as `[x, y]`. */
function modules(size: number): [number, number][] {
  return Array.from({ length: size * size }, (_, i) => [i % size, Math.floor(i / size)]);
}

/** Whether the module at `x`, `y` is in one of the code's three 7-module eyes. */
function inEye(eyes: { x: number; y: number }[], x: number, y: number): boolean {
  return eyes.some((eye) => Math.abs(x + 0.5 - eye.x) < 3.5 && Math.abs(y + 0.5 - eye.y) < 3.5);
}

describe("qrDrawing", () => {
  it("puts the eyes in the corners, inside the quiet zone", () => {
    const { size, eyes } = qrDrawing(URL);

    expect(size).toBe(41); // version 5 (37 modules) + 2 each side
    expect(eyes).toEqual([
      { x: 5.5, y: 5.5 }, // 2 quiet + 3.5 to the eye's centre
      { x: 35.5, y: 5.5 }, // 41 - 5.5
      { x: 5.5, y: 35.5 },
    ]);
  });

  it("leaves the eyes out of the path, as they're drawn round", () => {
    const { size, path, eyes } = qrDrawing(URL);
    const grid = filled(path, size);

    expect(modules(size).filter(([x, y]) => inEye(eyes, x, y) && grid[y][x])).toEqual([]);
  });

  it("makes the medallion a third of the code's width, in its middle", () => {
    const { medallion } = qrDrawing(URL);

    expect(medallion.x).toBe(20.5);
    expect(medallion.y).toBe(20.5);
    expect(medallion.r).toBeCloseTo(6.1667, 4); // 37 modules / 3 / 2
  });

  it("leaves a light gap round the medallion", () => {
    const { size, path, medallion } = qrDrawing(URL);
    const grid = filled(path, size);
    // A module's nearest point to the medallion's centre is at most half its diagonal (0.71)
    // closer than its own centre.
    const touching = ([x, y]: [number, number]) =>
      Math.hypot(x + 0.5 - medallion.x, y + 0.5 - medallion.y) - 0.71 <= medallion.r;

    expect(modules(size).filter(([x, y]) => grid[y][x] && touching([x, y]))).toEqual([]);
  });

  it("draws every other module as encoded, quiet zone included", () => {
    const { size, path, eyes, medallion } = qrDrawing(URL);
    const grid = filled(path, size);
    const { data } = encode(URL, { ecc: "H", border: 2 });
    const clear = ([x, y]: [number, number]) =>
      !inEye(eyes, x, y) &&
      Math.hypot(x + 0.5 - medallion.x, y + 0.5 - medallion.y) > medallion.r + 2;
    const others = modules(size).filter(clear);

    expect(others.length).toBeGreaterThan(1200); // most of the 1681 (41 x 41)
    expect(others.filter(([x, y]) => grid[y][x] !== data[y][x])).toEqual([]);
  });
});
