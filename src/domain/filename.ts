import type { VolumeKind } from "./types";

export type ParsedName = { series: string; kind: VolumeKind; number: number | null };

const VOLUME =
  /(?:^|[\s_\-.([])(?:tomes?|volumes?|vol|t|v)[\s._-]*(\d{1,4}(?:[.,]\d+)?)(?=$|[\s_\-.)\]])/i;
const CHAPTER =
  /(?:^|[\s_\-.([])(?:chapitres?|chapters?|chap|ch|scans?|c|#)[\s._-]*(\d{1,4}(?:[.,]\d+)?)(?=$|[\s_\-.)\]])/i;
const TRAILING = /(?:^|[\s_\-.#])(\d{1,4}(?:[.,]\d+)?)$/;

const toNumber = (s: string) => Number(s.replace(",", "."));

function clean(s: string): string {
  return s
    .replace(/[_.]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s\-–,([]+|[\s\-–,([]+$/g, "")
    .trim();
}

/** Devine la série et le numéro : « One Piece - Tome 12 [FR].pdf » → One Piece, tome 12. */
export function parseFilename(filename: string): ParsedName {
  const base = filename
    .replace(/^.*[\\/]/, "")
    .replace(/\.(pdf|cbz|zip)$/i, "")
    // Étiquettes d'équipe, de langue, d'année : [Team], (2004), {HD}
    .replace(/\[[^\]]*\]|\{[^}]*\}|\([^)]*\)/g, (m) =>
      /\b(?:t|v|ch|vol|tome)\W*\d/i.test(m) ? m : " ",
    )
    .replace(/\s+/g, " ")
    .trim();

  const vol = VOLUME.exec(base);
  const chap = CHAPTER.exec(base);
  if (vol || chap) {
    // « Vol 3 Ch 21 » est un chapitre : le chapitre est le plus précis des deux.
    const m = (chap ?? vol)!;
    const start = Math.min(vol?.index ?? Infinity, chap?.index ?? Infinity);
    const before = clean(base.slice(0, start));
    const after = clean(base.slice(m.index + m[0].length));
    return {
      series: before || after || "Sans titre",
      kind: chap ? "chapter" : "volume",
      number: toNumber(m[1]!),
    };
  }

  const tail = TRAILING.exec(base);
  if (tail) {
    const series = clean(base.slice(0, tail.index));
    return { series: series || "Sans titre", kind: "volume", number: toNumber(tail[1]!) };
  }
  return { series: clean(base) || "Sans titre", kind: "other", number: null };
}

/** Compare deux titres sans tenir compte des accents, de la casse ni de la ponctuation. */
export function titleKey(s: string): string {
  const key = s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
  return key || s.trim();
}
