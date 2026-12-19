import { readFileSync } from "node:fs";
import jsQR from "jsqr";
import sharp from "sharp";
import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import agedBrass from "./aged-brass.svg";
import QrCode from "./QrCode.svelte";

const FACE_PATH = "/icons/icon-192.png";
const face = readFileSync(new URL(`../../../static${FACE_PATH}`, import.meta.url));
const FACE_DATA = `data:image/png;base64,${face.toString("base64")}`;
const texture = readFileSync(new URL("aged-brass.svg", import.meta.url));
const TEXTURE_DATA = `data:image/svg+xml;base64,${texture.toString("base64")}`;

// About 8px a module, close to the dialog on a phone (DPI = pixels per inch, SVG units are 1/72").
const DENSITY = 576; // 8px x 72

/**
 * What a scanner reads from the code as drawn, face and brass texture included. Undefined if it
 * can't read it.
 */
async function scan(text: string): Promise<string | undefined> {
  const { body } = render(QrCode, { props: { text } });
  const svg = body
    .replace(`href="${FACE_PATH}"`, `href="${FACE_DATA}"`)
    .replace(`href="${agedBrass}"`, `href="${TEXTURE_DATA}"`);
  const { data, info } = await sharp(Buffer.from(svg), { density: DENSITY })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const read = jsQR(new Uint8ClampedArray(data), info.width, info.height, {
    inversionAttempts: "dontInvert",
  });
  return read?.data;
}

describe("QrCode", () => {
  it.each([
    ["the shortest handle", "https://recommend-o.vercel.app/@sam"],
    ["a medium handle", "https://recommend-o.vercel.app/@a-medium-length-handle"],
    // Version 7, which puts an alignment marker under the medallion.
    ["the longest handle", "https://recommend-o.vercel.app/@abcdefghijklmnopqrstuvwxyz0123"],
  ])("still scans with round eyes and a face in the middle, for %s", async (_, text) => {
    expect(await scan(text)).toBe(text);
  });

  it("uses the face and texture it's tested with", () => {
    const { body } = render(QrCode, { props: { text: "https://recommend-o.vercel.app/@sam" } });

    expect(body).toContain(`href="${FACE_PATH}"`);
    expect(body).toContain(`href="${agedBrass}"`);
  });
});
