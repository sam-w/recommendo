import { encode, QrCodeDataType } from "uqr";

/**
 * The light margin round the code, in modules, which scanners need to find it. The standard asks
 * for 4, but phone cameras manage with 2, and the slip it's printed on looks better tight.
 */
const QUIET_ZONE = 2;
/**
 * The medallion in the middle's diameter, as a share of the code's width. The scanning test stops
 * reading the longest handles' codes at about 42%; this leaves room for a phone camera.
 */
const MEDALLION_SHARE = 1 / 3;
/** How far past the medallion's edge modules are left out, measured to their centres. */
const MEDALLION_GAP = 1;

type Point = { x: number; y: number };

export type QrDrawing = {
  /** Width and height in modules, quiet zone included. */
  size: number;
  /**
   * An SVG path covering the dark modules, one unit per module, with a rectangle for each run of
   * them in a row. It leaves out the eyes and the modules under the medallion.
   */
  path: string;
  /** The centres of the three eyes (the position markers in the corners), each 7 modules wide. */
  eyes: Point[];
  /** The circle over the middle of the code, where nothing is drawn. */
  medallion: Point & { r: number };
};

/** A QR code for `text`, laid out to draw with round eyes and a medallion in the middle. */
export function qrDrawing(text: string): QrDrawing {
  // The highest error correction, so the code still reads with its middle covered.
  const { size, data, types } = encode(text, { ecc: "H", border: QUIET_ZONE });
  const centre = size / 2;
  const medallion = { x: centre, y: centre, r: ((size - 2 * QUIET_ZONE) * MEDALLION_SHARE) / 2 };
  const drawn = (x: number, y: number) =>
    data[y][x] &&
    types[y][x] !== QrCodeDataType.Position &&
    Math.hypot(x + 0.5 - centre, y + 0.5 - centre) >= medallion.r + MEDALLION_GAP;

  let path = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!drawn(x, y)) continue;
      const start = x;
      while (x + 1 < size && drawn(x + 1, y)) x++;
      const width = x - start + 1;
      path += `M${start} ${y}h${width}v1h-${width}z`;
    }
  }

  const near = QUIET_ZONE + 3.5;
  const far = size - near;
  const eyes = [
    { x: near, y: near },
    { x: far, y: near },
    { x: near, y: far },
  ];
  return { size, path, eyes, medallion };
}
