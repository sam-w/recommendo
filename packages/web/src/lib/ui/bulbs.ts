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
