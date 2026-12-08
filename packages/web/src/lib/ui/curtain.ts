// Velvet stage curtains, painted per pixel. Each fabric is a height field of folds, lit from
// centre stage with a velvet sheen, then roughened with pile grain and crushed-velvet mottling.
// Work is in linear light and converted to sRGB at the end. `weather` then ages the result.

/** Where the left curtain is tied back, as a fraction of its height. */
export const TIEBACK = 0.57;
/** How much of the curtain's width is left at the tieback. */
const GATHER = 0.38;
/** How wide the cloth below the tieback flares out to. */
const FLARE = 0.84;

/**
 * The left and right edges of the left curtain's cloth at height `v` (0 top, 1 bottom), as
 * fractions of its width. It hangs straight from the rail and is drawn in to the tieback. Below
 * that the cloth spreads again but sweeps out past the side of the screen, so it has left the
 * screen by the bottom rather than ending in a hem.
 */
export function curtainSpan(v: number): { left: number; right: number } {
  if (v <= TIEBACK) return { left: 0, right: 1 - (1 - GATHER) * (v / TIEBACK) ** 2.3 };
  const t = (v - TIEBACK) / (1 - TIEBACK);
  const width = GATHER + (FLARE - GATHER) * (1 - (1 - t) ** 2);
  // Puffs out a little below the cord, then sweeps away, clear of the screen just before the bottom.
  const u = Math.min(t / 0.9, 1);
  const right = GATHER * (1 - u) ** 1.6 + 0.32 * Math.sin(Math.PI * u) * (1 - u) - 0.05 * u;
  return { left: right - width, right };
}

/** Folds across a curtain `width` CSS px wide: a fold every ~26px, at least 3 so it reads as cloth. */
export function foldCount(width: number): number {
  return Math.min(Math.max(Math.round(width / 26), 3), 7);
}

/** RGBA pixels, row by row, ready for `new ImageData(data, width, height)`. */
export interface Painted {
  data: Uint8ClampedArray<ArrayBuffer>;
  width: number;
  height: number;
}

type Rgb = [number, number, number];

function linear(hex: string): Rgb {
  const channel = (i: number) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2;
  return [channel(1), channel(3), channel(5)];
}

// Tuned by eye and by comparing tone percentiles against the pelmet image's velvet.
const VELVET = linear("#6a0e10");
const SHEEN = linear("#c88078");

// Light falls from above centre stage, so from the right of the left curtain.
const LIGHT = normalize([0.5, -0.45, 0.74]);

function normalize([x, y, z]: Rgb): Rgb {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

function hash(x: number, y: number, seed: number): number {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise in [0, 1). */
function noise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};

/**
 * Fold height in [-1, 1] at fabric position `s` (0 to 1 across the cloth) and `drop`, how far down
 * the cloth in screen heights. Folds of a few sizes overlap and wander, so no two look alike;
 * crests are broad and the hollows between them narrow, as in hanging cloth.
 */
function foldHeight(s: number, drop: number, folds: number, seed: number): number {
  const wander =
    0.035 * Math.sin(2 * Math.PI * 1.7 * s + 1.1 + seed + 0.8 * drop) +
    0.02 * Math.sin(2 * Math.PI * 3.3 * s + 2 + seed - 1.6 * drop) +
    (0.25 / folds) * (noise(s * folds * 1.5, drop * 2.5, seed) - 0.5);
  const theta = 2 * Math.PI * folds * (s + wander);
  const fold = 2 * ((1 + Math.sin(theta)) / 2) ** 0.6 - 1;
  const depth = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.45 * folds * s + 2.3 + seed);
  const broad = Math.sin(2 * Math.PI * 0.4 * folds * (s + 0.5 * wander) + seed);
  return 0.7 * depth * fold + 0.3 * broad;
}

// Linear light to sRGB, by table: a power per channel per pixel is the slowest part otherwise.
const SRGB = Float32Array.from({ length: 4097 }, (_, i) => 255 * (i / 4096) ** (1 / 2.2));
const toSrgb = (c: number) => SRGB[Math.round(Math.min(c, 1) * 4096)];

interface FabricOptions {
  /** Canvas size in device px. */
  width: number;
  height: number;
  /** Device px per CSS px. */
  scale: number;
  folds: number;
  seed: number;
  /** Edges of the cloth at height `v`, as fractions of the width; outside is transparent. */
  span: (v: number) => { left: number; right: number };
  /** Brightness of the stage light at `x`, `y` (device px) and fabric position `s`. */
  light: (x: number, y: number, s: number) => number;
}

/** A typical screen height in CSS px, the scale over which folds wander. */
const SCREEN = 900;

function paintFabric(o: FabricOptions): Painted {
  const { width: w, height: h, scale, folds, seed } = o;
  const data = new Uint8ClampedArray(w * h * 4);

  // Fold heights first, so each pixel's surface slope comes from its neighbours.
  const depth = (0.3 * w) / folds;
  const field = new Float32Array((w + 1) * (h + 1));
  const lefts = new Float32Array(h + 1);
  const rights = new Float32Array(h + 1);
  for (let y = 0; y <= h; y++) {
    const { left, right } = o.span(y / h);
    lefts[y] = left * w;
    rights[y] = right * w;
    const drop = y / (SCREEN * scale);
    for (let x = 0; x <= w; x++) {
      const s = (x - lefts[y]) / (rights[y] - lefts[y]);
      field[y * (w + 1) + x] = depth * foldHeight(s, drop, folds, seed);
    }
  }

  const rgb: Rgb = [0, 0, 0];
  for (let y = 0; y < h; y++) {
    const edge = rights[y];
    const cloth = edge - lefts[y];
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const fold = field[y * (w + 1) + x];
      const alpha = Math.min(Math.max(edge + fold * 0.15 - x, 0), 1);
      if (alpha === 0) continue;

      // Surface normal from the fold slope; facing the light it shines, turned away it falls dark.
      const dx = field[y * (w + 1) + x + 1] - fold;
      const dy = field[(y + 1) * (w + 1) + x] - fold;
      const len = Math.hypot(dx, dy, 1);
      const diffuse = Math.max((-dx * LIGHT[0] - dy * LIGHT[1] + LIGHT[2]) / len, 0);
      const stage = o.light(x, y, (x - lefts[y]) / cloth);

      // Velvet: bright where it faces the light, a pinkish sheen where the pile turns away from
      // the eye, and darker down in the troughs between folds. Pile grain, streaks along the
      // pile and broad crushed patches roughen it. The cloth's edge rolls away into shadow.
      const sheen = 0.9 * (1 - 1 / len) ** 1.4 * (0.15 + 0.85 * diffuse);
      const hollow = 0.35 + 0.65 * smoothstep(-depth, depth, fold);
      const lit = (0.03 + 2.4 * diffuse ** 2.6) * hollow;
      const cx = x / scale;
      const cy = y / scale;
      const pile =
        1 +
        0.07 * (hash(x, y, seed) - 0.5) +
        0.12 * (noise(cx / 2.5, cy / 70, seed + 1) - 0.5) +
        0.22 * (noise(cx / 35, cy / 55, seed + 2) - 0.5);
      const shade = stage * pile * (0.45 + 0.55 * smoothstep(0, 3 * scale, edge - x));
      for (let c = 0; c < 3; c++) rgb[c] = (VELVET[c] * lit + SHEEN[c] * sheen) * shade;

      data[i] = toSrgb(rgb[0]);
      data[i + 1] = toSrgb(rgb[1]);
      data[i + 2] = toSrgb(rgb[2]);
      data[i + 3] = 255 * alpha;
    }
  }
  return { data, width: w, height: h };
}

/**
 * The left curtain, drawn back to its tieback, `width` x `height` CSS px. Mirror it for the right.
 * The tieback cord is drawn over it by `drawTieback`, then both are aged with `weather`.
 */
export function paintCurtain(width: number, height: number, scale: number): Painted {
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const folds = foldCount(width);
  return paintFabric({
    width: w,
    height: h,
    scale,
    folds,
    seed: 3,
    span: curtainSpan,
    // Offstage is dark; light pools around the middle and fades lower down. The valance shades
    // the top.
    light: (_x, y, s) =>
      (0.45 + 0.55 * smoothstep(0, 0.9, s)) *
      (0.75 + 0.25 * Math.sin(Math.PI * Math.min(y / h + 0.15, 1))) *
      (0.35 + 0.65 * smoothstep(40 * scale, 140 * scale, y)),
  });
}

/** Pieces of the pelmet's trim, so the tieback matches it: a strip of its rope and a tassel. */
export interface TiebackArt {
  cord: ImageBitmap;
  tassel: ImageBitmap;
}

/**
 * A rope around the left curtain's gather, with a tassel hanging from its end. `width` and
 * `height` are the curtain's CSS size; `ctx` draws in device px.
 */
export function drawTieback(
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D,
  width: number,
  height: number,
  scale: number,
  { cord, tassel }: TiebackArt,
) {
  ctx.save();
  ctx.scale(scale, scale);
  const y = TIEBACK * height;
  const thick = Math.min(Math.max(width * 0.06, 4), 9);
  const start = -thick;
  const end = curtainSpan(TIEBACK).right * width + thick * 0.6;
  // The rope bows down as it wraps the bunched cloth.
  const sag = thick * 0.9;
  const centre = (x: number) => {
    const u = (x - start) / (end - start);
    return y + sag * 4 * u * (1 - u) + sag * 0.3 * u;
  };

  // Its shadow on the cloth, then the rope itself, one column at a time so its twist follows
  // the bow. The strip is scaled to the rope's thickness, keeping its proportions.
  ctx.strokeStyle = "rgb(0 0 0 / 0.55)";
  ctx.lineWidth = thick;
  ctx.lineCap = "round";
  ctx.filter = `blur(${thick * 0.4}px)`;
  ctx.beginPath();
  for (let x = start; x <= end; x += 1) ctx.lineTo(x, centre(x) + thick * 0.45);
  ctx.stroke();
  ctx.filter = "none";

  const stretch = cord.height / thick;
  for (let x = start; x < end; x += 1) {
    const from = (((x - start) * stretch) % (cord.width - stretch)) | 0;
    ctx.drawImage(cord, from, 0, stretch, cord.height, x, centre(x) - thick / 2, 1.05, thick);
  }

  // The tassel hangs from a knot at the rope's end.
  const tasselHeight = thick * 6.5;
  const tasselWidth = (tasselHeight * tassel.width) / tassel.height;
  ctx.shadowColor = "rgb(0 0 0 / 0.6)";
  ctx.shadowBlur = thick * 0.6;
  ctx.shadowOffsetX = thick * 0.25;
  ctx.shadowOffsetY = thick * 0.4;
  ctx.drawImage(
    tassel,
    end - tasselWidth / 2,
    centre(end) - thick * 0.4,
    tasselWidth,
    tasselHeight,
  );
  ctx.restore();
}

/**
 * Ages a painted curtain and its tieback in place: the dye fades and shifts in broad patches, worn patches
 * go dusty and pale, stains darken it, and film grain and specks of dust sit over everything.
 * Transparent pixels are left alone.
 */
export function weather({ data, width, height }: Painted, scale: number, seed: number) {
  for (let y = 0; y < height; y++) {
    const cy = y / scale;
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i + 3] === 0) continue;
      const cx = x / scale;
      let r = data[i];
      let g = data[i + 1];
      let b = data[i + 2];

      // Uneven dye: redder here, bluer there.
      r *= 1 + 0.12 * (noise(cx / 120, cy / 200, seed + 10) - 0.5);
      b *= 1 + 0.3 * (noise(cx / 140, cy / 180, seed + 11) - 0.5);

      // Faded overall, and worn pale and dusty in patches where the pile has flattened.
      const lum = 0.3 * r + 0.59 * g + 0.11 * b;
      const worn =
        0.03 +
        0.25 * smoothstep(0.55, 0.85, noise(cx / 70, cy / 110, seed + 12)) +
        0.15 * smoothstep(0.5, 0.9, noise(cx / 12, cy / 30, seed + 13));
      r += (lum * 1.1 + 8 - r) * worn;
      g += (lum * 1.0 + 6 - g) * worn;
      b += (lum * 0.95 + 4 - b) * worn;

      // Stains: soft darker, browner blotches.
      const blot =
        0.65 * noise(cx / 45, cy / 60, seed + 14) + 0.35 * noise(cx / 17, cy / 23, seed + 19);
      const stain = 0.22 * smoothstep(0.58, 0.78, blot);
      r *= 1 - stain;
      g *= 1 - stain * 0.8;
      b *= 1 - stain * 1.2;

      // Grain, fine and coarse, then the odd fleck of dust.
      const grain =
        12 * (hash(x, y, seed + 15) + hash(x, y, seed + 16) - 1) +
        9 * (noise(cx / 1.4, cy / 1.4, seed + 17) - 0.5);
      const dust = hash(Math.floor(cx), Math.floor(cy), seed + 18) > 0.998 ? 18 : 0;
      data[i] = r + grain + dust;
      data[i + 1] = g + grain + dust;
      data[i + 2] = b + grain + dust;
    }
  }
}
