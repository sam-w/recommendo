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
 * `bulbs` with the four corner bulbs of a `width` × `height` rectangle moved `pull` px inward on
 * each axis, away from a rounded corner's outer edge.
 */
export function pullCorners(bulbs: Bulb[], width: number, height: number, pull: number): Bulb[] {
  return bulbs.map((bulb) => {
    const out = outward(bulb, width, height);
    if (out.x === 0 || out.y === 0) return bulb;
    return { x: bulb.x - out.x * pull, y: bulb.y - out.y * pull };
  });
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

/**
 * Which of `count` bulbs start a flicker this tick, when ticking every `tickMs`, so that each
 * flickers about once every `everyMs`. `random` (from 0 up to 1) decides how many and which.
 */
export function pickFlickers(
  count: number,
  tickMs: number,
  everyMs: number,
  random: () => number = Math.random,
): number[] {
  const expected = (count * tickMs) / everyMs;
  const howMany = Math.floor(expected + random());
  return Array.from({ length: howMany }, () => Math.floor(random() * count));
}

/**
 * An SVG path outlining a rectangle with corners rounded to `radius`, clockwise from the top-left.
 * The radius shrinks to fit a rectangle too small for it.
 */
export function roundedRectPath(
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  const arc = (toX: number, toY: number) => `A${r} ${r} 0 0 1 ${toX} ${toY}`;
  return [
    `M${x + r} ${y}`,
    `H${x + width - r}`,
    arc(x + width, y + r),
    `V${y + height - r}`,
    arc(x + width - r, y + height),
    `H${x + r}`,
    arc(x, y + height - r),
    `V${y + r}`,
    arc(x + r, y),
    "Z",
  ].join("");
}
