import { planSlices, type Slice } from "../domain/slices";
import type { Volume } from "../domain/types";
import { loadPage } from "./cloud";
import { loadPdfJs, PDFJS, type PdfDocument } from "./pdfjs";
import type { Settings } from "./settings";
import { openArchive } from "./zip";

/** Un fichier ouvert, prêt à dessiner ses pages une par une. */
export type Source = {
  /** Les vraies pages : une image qui en contient plusieurs est déjà découpée. */
  pages: Slice[];
  /** Dessine la page dans le canevas. */
  draw(page: Slice, canvas: HTMLCanvasElement): Promise<void>;
  close(): Promise<void>;
};

const SIZES: Record<Settings["quality"], { long: number; strip: number }> = {
  light: { long: 1500, strip: 800 },
  standard: { long: 2000, strip: 1000 },
  max: { long: 2800, strip: 1400 },
};
const MAX_AREA = 16_000_000; // limite des canevas sur iPhone

/** Échelle de rendu : assez pour lire, jamais plus que l'image d'origine (`native`). */
export function renderScale(w: number, h: number, native: number, q: Settings["quality"]): number {
  const target = h / w > 2.2 ? SIZES[q].strip / w : SIZES[q].long / Math.max(w, h);
  return Math.min(target, native, Math.sqrt(MAX_AREA / (w * h)));
}

export class PasswordNeeded extends Error {}

export async function openSource(file: File, q: Settings["quality"], password?: string) {
  const head = new Uint8Array(await file.slice(0, 1024).arrayBuffer());
  const isZip = head[0] === 0x50 && head[1] === 0x4b;
  if (isZip) return openZip(file, q);
  if (new TextDecoder("latin1").decode(head).includes("%PDF")) return openPdf(file, q, password);
  throw new Error("Ce fichier n'est ni un PDF ni un CBZ.");
}

async function openPdf(file: File, q: Settings["quality"], password?: string): Promise<Source> {
  const pdfjs = await loadPdfJs();

  // Lecture par morceaux : un scan de 300 Mo n'est jamais chargé en entier en mémoire.
  class FileRange extends pdfjs.PDFDataRangeTransport {
    requestDataRange(begin: number, end: number) {
      void file
        .slice(begin, end)
        .arrayBuffer()
        .then((b) => this.onDataRange(begin, new Uint8Array(b)));
    }
  }
  const task = pdfjs.getDocument({
    range: new FileRange(file.size, null),
    rangeChunkSize: 1 << 20,
    disableAutoFetch: true,
    disableStream: true,
    wasmUrl: `${PDFJS}wasm/`,
    cMapUrl: `${PDFJS}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${PDFJS}standard_fonts/`,
    iccUrl: `${PDFJS}iccs/`,
    ...(password ? { password } : {}),
  });
  let doc: PdfDocument;
  try {
    doc = await task.promise;
  } catch (e) {
    await task.destroy();
    if (e instanceof Error && e.name === "PasswordException") throw new PasswordNeeded();
    throw new Error("PDF illisible ou abîmé.", { cause: e });
  }

  // Résolution réelle des scans, mesurée sur trois pages, pour ne pas gonfler les images.
  let native = 0;
  const samples = new Set([1, Math.ceil(doc.numPages / 2), doc.numPages]);
  for (const n of samples) {
    const page = await doc.getPage(n);
    const { width } = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    ops.fnArray.forEach((fn, i) => {
      if (fn !== pdfjs.OPS.paintImageXObject) return;
      const w = ops.argsArray[i]![1];
      if (typeof w === "number") native = Math.max(native, w / width);
    });
    page.cleanup();
  }

  const sizes: [number, number][] = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const { width, height } = (await doc.getPage(n)).getViewport({ scale: 1 });
    sizes.push([width, height]);
  }

  return {
    pages: planSlices(sizes),
    async draw({ src, part, parts }, canvas) {
      const page = await doc.getPage(src + 1);
      const [width, full] = sizes[src]!;
      const height = full / parts;
      const scale = renderScale(width, height, native || Infinity, q);
      const viewport = page.getViewport({ scale, offsetY: -part * height * scale });
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      // « print » : le rendu continue même si l'onglet passe en arrière-plan.
      await page.render({ canvas, viewport, intent: "print", background: "#fff" }).promise;
      // L'image d'origine reste en mémoire tant qu'il en reste des pages à tirer.
      if (part === parts - 1) page.cleanup();
    },
    close: () => task.destroy(),
  };
}

const IMAGE = /\.(jpe?g|png|webp|gif|avif|bmp)$/i;

async function openZip(file: File, q: Settings["quality"]): Promise<Source> {
  const entries = (await openArchive(file))
    .filter((e) => IMAGE.test(e.name) && !/(^|\/)(__MACOSX|\.)/.test(e.name))
    .sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
  if (!entries.length) throw new Error("Aucune image dans cette archive.");
  return fromImages(
    entries.map(({ name, read }) => async () => {
      try {
        return await createImageBitmap(await read());
      } catch {
        throw new Error(`Image illisible : ${name}`);
      }
    }),
    q,
  );
}

/** Un tome déjà importé, relu depuis ses propres images pour le remettre en page. */
export function openStored(v: Volume, q: Settings["quality"]): Promise<Source> {
  return fromImages(
    v.pages.map((_, n) => async () => createImageBitmap(await loadPage(v, n))),
    q,
    v.pages.map(([w, h]) => [w, h]),
  );
}

async function fromImages(
  load: (() => Promise<ImageBitmap>)[],
  q: Settings["quality"],
  known?: [number, number][],
): Promise<Source> {
  // Une seule image ouverte à la fois : elles pèsent lourd une fois décompressées.
  let open: { n: number; image: ImageBitmap } | null = null;
  const get = async (n: number) => {
    if (open?.n !== n) {
      open?.image.close();
      open = null;
      open = { n, image: await load[n]!() };
    }
    return open.image;
  };
  const sizes = known ?? [];
  if (!known)
    for (let n = 0; n < load.length; n++) {
      const { width, height } = await get(n);
      sizes.push([width, height]);
    }
  return {
    pages: planSlices(sizes),
    async draw({ src, part, parts }, canvas) {
      const image = await get(src);
      const height = image.height / parts;
      const scale = renderScale(image.width, height, 1, q);
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d")!;
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(
        image,
        0,
        part * height,
        image.width,
        height,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    },
    close() {
      open?.image.close();
      open = null;
      return Promise.resolve();
    },
  };
}
