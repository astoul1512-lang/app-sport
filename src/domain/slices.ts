export type Slice = { src: number; part: number; parts: number };

/**
 * Certains scans collent plusieurs pages en une seule image très haute (16 pages de 1200 px
 * dans une image de 19 200 px) : affichée d'un bloc, elle est illisible. On la redécoupe quand
 * sa hauteur tombe juste sur un nombre entier de pages normales du même fichier.
 * Une vraie bande verticale n'a pas de page normale à laquelle se comparer : elle reste entière.
 */
export function planSlices(sizes: (readonly [number, number])[]): Slice[] {
  const ratios = sizes.map(([w, h]) => h / w);
  const normal = ratios.filter((r) => r > 1.2 && r < 1.8).sort((a, b) => a - b);
  const usual = normal[Math.floor(normal.length / 2)];
  return ratios.flatMap((r, src) => {
    const n = usual ? r / usual : 1;
    const parts = Math.round(n);
    // Écart toléré : 3 % d'une page par page collée, pour les arrondis de l'image.
    if (parts < 2 || Math.abs(n - parts) > Math.min(0.25, 0.03 * parts))
      return [{ src, part: 0, parts: 1 }];
    return Array.from({ length: parts }, (_, part) => ({ src, part, parts }));
  });
}
