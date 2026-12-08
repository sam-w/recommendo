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
 * A random wait before the next of a run of events that each come at random, `meanMs` apart on
 * average. `random` returns from 0 up to 1.
 */
export function randomWait(meanMs: number, random: () => number = Math.random): number {
  return -Math.log(1 - random()) * meanMs;
}

export type Band = { x: number; y: number; width: number; height: number };

/**
 * Where the light of a ring of bulbs around a `width` × `height` rectangle can fall: four bands,
 * reaching `reach` px either side of the edges, that cover that area without overlapping. If the
 * rectangle is too small to have a middle, the top and bottom bands meet and there are only two.
 */
export function lightBands(width: number, height: number, reach: number): Band[] {
  const top = Math.min(reach, height / 2);
  const bottom = Math.max(height - reach, height / 2);
  const left = Math.min(reach, width / 2);
  const right = Math.max(width - reach, width / 2);
  const across = width + 2 * reach;
  const bands = [
    { x: -reach, y: -reach, width: across, height: top + reach },
    { x: -reach, y: bottom, width: across, height: height + reach - bottom },
  ];
  if (bottom > top) {
    bands.push(
      { x: -reach, y: top, width: left + reach, height: bottom - top },
      { x: right, y: top, width: width + reach - right, height: bottom - top },
    );
  }
  return bands;
}

/** The `bulbs` whose light, reaching `radius` px around each, falls in `band`. */
export function bulbsIn(bulbs: Bulb[], band: Band, radius: number): Bulb[] {
  return bulbs.filter(
    ({ x, y }) =>
      x + radius > band.x &&
      x - radius < band.x + band.width &&
      y + radius > band.y &&
      y - radius < band.y + band.height,
  );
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
