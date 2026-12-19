export type Bulb = { x: number; y: number };

/**
 * Bulb centres around the edge of a `width` × `height` rectangle, clockwise from the top-left
 * corner. Every corner gets a bulb and each edge is split evenly, as close to `spacing` apart as
 * whole gaps allow. The count is a multiple of `period`, so a pattern repeating every `period`
 * bulbs goes evenly all the way round: the longer side takes a gap or two more or less, where it
 * shows least.
 */
export function bulbPositions(width: number, height: number, spacing: number, period = 1): Bulb[] {
  if (width <= 0 || height <= 0 || spacing <= 0) return [];
  let across = Math.max(1, Math.round(width / spacing));
  let down = Math.max(1, Math.round(height / spacing));
  if (across >= down) across = fitGaps(width / spacing, down, period);
  else down = fitGaps(height / spacing, across, period);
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
 * The whole number of gaps nearest `ideal` along one side that, with `other` gaps along the
 * next, makes the ring's bulb count a multiple of `period`.
 */
function fitGaps(ideal: number, other: number, period: number): number {
  let best = 0;
  for (let gaps = 1; gaps <= Math.ceil(ideal) + period; gaps++) {
    const fits = (2 * (gaps + other)) % period === 0;
    // Ties go to the higher count, as Math.round's do.
    if (fits && (!best || Math.abs(gaps - ideal) <= Math.abs(best - ideal))) best = gaps;
  }
  return best;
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
  return { x: edge(bulb.x, width), y: edge(bulb.y, height) };
}

// Positions come from float division, so allow for rounding on the far edges.
const edge = (value: number, size: number) => (value < 0.5 ? -1 : value > size - 0.5 ? 1 : 0);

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

/** CSS background values for one layer of light: one gradient per bulb. */
export type LightLayer = { image: string; position: string; size: string };

/**
 * One radial gradient of `glowRadius` px per bulb, coloured by the custom property `stops` and
 * centred on the bulb moved by `shift`. Each gradient is sized to its own square rather than the
 * whole layer, so painting a tile draws only the few that reach it.
 */
export function lightLayer(
  bulbs: Bulb[],
  glowRadius: number,
  stops: string,
  shift: (bulb: Bulb) => Bulb,
): LightLayer {
  const gradient = `radial-gradient(circle ${glowRadius}px var(--interp,), var(${stops}))`;
  return {
    image: bulbs.map(() => gradient).join(", ") || "none",
    position: bulbs
      .map(shift)
      .map(({ x, y }) => `${x - glowRadius}px ${y - glowRadius}px`)
      .join(", "),
    size: `${glowRadius * 2}px ${glowRadius * 2}px`,
  };
}

/**
 * A CSS mask image for a layer of `width` × `height` px holding a channel `channelWidth` px wide,
 * whose outer edge sits `outset` px in from the layer's edges. Its outer and inner corners are
 * rounded to `outerRadius` and `innerRadius`. It shows the channel, or with `outside` everything
 * but it.
 */
export function channelMask(mask: {
  width: number;
  height: number;
  outset: number;
  channelWidth: number;
  outerRadius: number;
  innerRadius: number;
  outside?: boolean;
}): string {
  const { width, height, outset, channelWidth } = mask;
  const inset = (offset: number, r: number) =>
    roundedRectPath(offset, offset, width - 2 * offset, height - 2 * offset, r);
  const path = [
    mask.outside ? `M0 0H${width}V${height}H0Z` : "",
    inset(outset, mask.outerRadius),
    inset(outset + channelWidth, mask.innerRadius),
  ].join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path fill-rule="evenodd" d="${path}"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
