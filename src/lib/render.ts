import { detectMargins } from "../domain/crop";
import { packBlobs } from "../domain/pack";
import type { PageInfo } from "../domain/types";
import { db, toStored } from "./db";
import type { Settings } from "./settings";
import type { Source } from "./source";

const encode = (c: HTMLCanvasElement, type: string, q: number) =>
  new Promise<Blob>((ok, ko) =>
    c.toBlob((b) => (b ? ok(b) : ko(new Error("Mémoire insuffisante pour cette page."))), type, q),
  );

function shrink(from: HTMLCanvasElement, width: number, maxHeight = Infinity): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.min(width, from.width);
  const full = Math.round((from.height * c.width) / from.width);
  c.height = Math.max(1, Math.min(full, maxHeight));
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(from, 0, 0, c.width, full);
  return c;
}

const QUALITY = { light: 0.72, standard: 0.8, max: 0.88 } as const;

/** Dessine toutes les pages d'une source et les range sur l'appareil sous l'identifiant donné. */
export async function renderPages(
  id: string,
  source: Source,
  quality: Settings["quality"],
  onProgress: (done: number, total: number) => void,
): Promise<{ pages: PageInfo[]; bytes: number; ext: string }> {
  const d = await db();
  const canvas = document.createElement("canvas");
  const pages: PageInfo[] = [];
  const thumbs: Uint8Array[] = [];
  let bytes = 0;
  let type = "image/webp";
  try {
    for (const [n, slice] of source.pages.entries()) {
      await source.draw(slice, canvas);
      let blob = await encode(canvas, type, QUALITY[quality]);
      if (blob.type !== type) {
        // Safari ne sait pas écrire de WebP : JPEG pour tout le tome.
        type = "image/jpeg";
        blob = await encode(canvas, type, QUALITY[quality]);
      }
      await d.put("pages", await toStored(blob), [id, n]);
      bytes += blob.size;

      const small = shrink(canvas, 400);
      const px = small.getContext("2d")!.getImageData(0, 0, small.width, small.height);
      const margins = detectMargins(px.data, small.width, small.height);
      pages.push([canvas.width, canvas.height, ...margins].map((x) => +x.toFixed(4)) as PageInfo);

      const thumb = await encode(shrink(small, 140, 280), "image/jpeg", 0.7);
      thumbs.push(new Uint8Array(await thumb.arrayBuffer()));
      if (n === 0) {
        const cover = await encode(shrink(canvas, 480, 960), "image/jpeg", 0.82);
        await d.put("covers", await toStored(cover), id);
      }
      onProgress(n + 1, source.pages.length);
    }
  } finally {
    canvas.width = canvas.height = 0;
    await source.close();
  }
  const packed = packBlobs(thumbs);
  await d.put("thumbs", { d: packed.buffer as ArrayBuffer, t: "application/octet-stream" }, id);
  return { pages, bytes, ext: type === "image/webp" ? "webp" : "jpg" };
}
