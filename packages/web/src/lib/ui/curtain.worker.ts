// Paints the stage curtain off the main thread; it takes a few hundred milliseconds.
import cordUrl from "#lib/assets/tieback-cord.webp";
import tasselUrl from "#lib/assets/tieback-tassel.webp";
import { drawTieback, paintCurtain, weather, type Painted, type TiebackArt } from "./curtain.ts";

export interface CurtainRequest {
  scale: number;
  width: number;
  height: number;
}

const bitmap = async (url: string) => createImageBitmap(await (await fetch(url)).blob());
const artPromise: Promise<TiebackArt> = Promise.all([bitmap(cordUrl), bitmap(tasselUrl)]).then(
  ([cord, tassel]) => ({ cord, tassel }),
);

addEventListener("message", async ({ data }: MessageEvent<CurtainRequest>) => {
  const curtain = tiedBack(data.width, data.height, data.scale, await artPromise);
  weather(curtain, data.scale, 3);
  postMessage(curtain, { transfer: [curtain.data.buffer] });
});

/** The left curtain with its tieback drawn over it, so the cord ages along with the cloth. */
function tiedBack(width: number, height: number, scale: number, art: TiebackArt): Painted {
  const cloth = paintCurtain(width, height, scale);
  const canvas = new OffscreenCanvas(cloth.width, cloth.height);
  const ctx = canvas.getContext("2d")!;
  ctx.putImageData(new ImageData(cloth.data, cloth.width, cloth.height), 0, 0);
  drawTieback(ctx, width, height, scale, art);
  const { data } = ctx.getImageData(0, 0, cloth.width, cloth.height);
  return { data, width: cloth.width, height: cloth.height };
}
