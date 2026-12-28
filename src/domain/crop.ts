/**
 * Repère les marges unies (blanches ou noires) d'une page.
 * Renvoie les fractions à rogner [gauche, haut, droite, bas], 12 % au plus par côté :
 * au-delà, c'est probablement une case vide voulue par l'auteur.
 */
export function detectMargins(
  rgba: Uint8ClampedArray | Uint8Array,
  w: number,
  h: number,
): [number, number, number, number] {
  const MAX = 0.12;
  const lum = (x: number, y: number) => {
    const i = (y * w + x) * 4;
    return rgba[i]! * 0.3 + rgba[i + 1]! * 0.59 + rgba[i + 2]! * 0.11;
  };
  const corners = [lum(0, 0), lum(w - 1, 0), lum(0, h - 1), lum(w - 1, h - 1)].sort(
    (a, b) => a - b,
  );
  const bg = (corners[1]! + corners[2]!) / 2;
  if (bg > 40 && bg < 215) return [0, 0, 0, 0];

  const plain = (count: number, at: (i: number) => number) => {
    let off = 0;
    for (let i = 0; i < count; i++) if (Math.abs(at(i) - bg) > 40) off++;
    return off <= count * 0.01;
  };
  const scan = (size: number, line: (i: number) => boolean) => {
    const max = Math.floor(size * MAX);
    let n = 0;
    while (n < max && line(n)) n++;
    // Une ligne de respiration pour ne jamais mordre sur le dessin.
    return Math.max(0, n - 1) / size;
  };
  return [
    scan(w, (x) => plain(h, (y) => lum(x, y))),
    scan(h, (y) => plain(w, (x) => lum(x, y))),
    scan(w, (x) => plain(h, (y) => lum(w - 1 - x, y))),
    scan(h, (y) => plain(w, (x) => lum(x, h - 1 - y))),
  ];
}
