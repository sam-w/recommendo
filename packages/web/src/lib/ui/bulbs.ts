export type Bulb = { x: number; y: number };

/**
 * Bulb centres around the edge of a `width` × `height` rectangle, clockwise from the top-left
 * corner. Every corner gets a bulb and each edge is split evenly, as close to `spacing` apart as
 * whole gaps allow.
 */
export function bulbPositions(width: number, height: number, spacing: number): Bulb[] {
  if (width <= 0 || height <= 0 || spacing <= 0) return [];
  const across = Math.max(1, Math.round(width / spacing));
  const down = Math.max(1, Math.round(height / spacing));
  const stepX = width / across;
  const stepY = height / down;

  const bulbs: Bulb[] = [];
  for (let i = 0; i < across; i++) bulbs.push({ x: i * stepX, y: 0 });
  for (let j = 0; j < down; j++) bulbs.push({ x: width, y: j * stepY });
  for (let i = across; i > 0; i--) bulbs.push({ x: i * stepX, y: height });
  for (let j = down; j > 0; j--) bulbs.push({ x: 0, y: j * stepY });
  return bulbs;
}

/**
 * The outward direction of a bulb on the edge of a `width` × `height` rectangle: -1, 0 or 1 on
 * each axis. Corner bulbs point out diagonally.
 */
export function outward(bulb: Bulb, width: number, height: number): Bulb {
  // Positions come from float division, so allow for rounding on the far edges.
  const edge = (value: number, size: number) => (value < 0.5 ? -1 : value > size - 0.5 ? 1 : 0);
  return { x: edge(bulb.x, width), y: edge(bulb.y, height) };
}

export type Flicker = { period: number; phase: number };

/**
 * When bulb `index` flickers: once every `period` seconds (8–12), starting `phase` seconds into
 * that period. Pseudo-random but fixed for a given `seed` and `index`, so bulbs keep their
 * timing across re-renders while differing from each other and between rings.
 */
export function flickerTiming(seed: number, index: number): Flicker {
  const period = 8 + 4 * unitHash(seed, index * 2);
  const phase = period * unitHash(seed, index * 2 + 1);
  return { period, phase };
}

/** A well-mixed integer hash of `seed` and `n`, scaled to [0, 1). */
function unitHash(seed: number, n: number): number {
  let h = (seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296; // 2^32
}
