import type { PageInfo } from "./types";

export const isWide = (p: PageInfo | undefined) => !!p && p[0] > p[1] * 1.1;

/**
 * Regroupe les pages en vues. En double page, la couverture est seule, puis les pages
 * vont par deux ; une planche déjà large occupe toute la vue. L'ordre est celui de
 * lecture : c'est l'affichage qui place la première page à droite pour un manga.
 */
export function buildSpreads(pages: PageInfo[], double: boolean, shift = false): number[][] {
  if (!double) return pages.map((_, i) => [i]);
  const out: number[][] = [];
  let i = 0;
  if (pages.length && !shift) out.push([i++]);
  while (i < pages.length) {
    if (isWide(pages[i]) || i + 1 >= pages.length || isWide(pages[i + 1])) {
      out.push([i]);
      i += 1;
    } else {
      out.push([i, i + 1]);
      i += 2;
    }
  }
  return out;
}

export function spreadIndexOf(spreads: number[][], page: number): number {
  const i = spreads.findIndex((s) => s.includes(page));
  return i < 0 ? 0 : i;
}

export type Box = { width: number; height: number };

/** Taille visible d'une page, marges rognées ou non. */
export function pageBox(p: PageInfo, crop: boolean): Box {
  if (!crop) return { width: p[0], height: p[1] };
  return { width: p[0] * (1 - p[2] - p[4]), height: p[1] * (1 - p[3] - p[5]) };
}

export type Fit = "page" | "width" | "height";

/** Met les pages d'une vue à la même hauteur, puis à l'échelle de l'écran. */
export function layoutSpread(boxes: Box[], view: Box, fit: Fit): Box[] {
  if (!boxes.length || !view.width || !view.height)
    return boxes.map(() => ({ width: 0, height: 0 }));
  const ratios = boxes.map((b) => b.width / b.height);
  const total = ratios.reduce((a, b) => a + b, 0);
  const byWidth = view.width / total;
  const height =
    fit === "width" ? byWidth : fit === "height" ? view.height : Math.min(byWidth, view.height);
  return ratios.map((r) => ({ width: r * height, height }));
}
