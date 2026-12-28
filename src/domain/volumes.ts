import type { Progress, Volume } from "./types";

const KIND_ORDER = { volume: 0, chapter: 1, other: 2 } as const;

export function compareVolumes(a: Volume, b: Volume): number {
  return (
    KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
    (a.number ?? Infinity) - (b.number ?? Infinity) ||
    a.title.localeCompare(b.title, "fr", { numeric: true }) ||
    a.created_at.localeCompare(b.created_at) ||
    0
  );
}

const fmt = (n: number) => String(n).replace(".", ",");

export function volumeLabel(v: Pick<Volume, "kind" | "number" | "title">): string {
  if (v.number === null) return v.title || "Hors-série";
  return `${v.kind === "chapter" ? "Chapitre" : "Tome"} ${fmt(v.number)}`;
}

/** Part lue, de 0 à 1. */
export function fractionRead(v: Volume, p: Progress | undefined): number {
  if (!p) return 0;
  if (p.finished) return 1;
  if (v.page_count <= 1) return 0;
  return Math.min(1, p.page / (v.page_count - 1));
}

/** Le tome à ouvrir : celui en cours, sinon le premier non terminé, sinon le premier. */
export function nextToRead(
  volumes: Volume[],
  progress: (id: string) => Progress | undefined,
): Volume | undefined {
  const started = volumes
    .filter((v) => {
      const p = progress(v.id);
      return p && !p.finished && p.page > 0;
    })
    .sort((a, b) =>
      (progress(b.id)!.last_read_at ?? "").localeCompare(progress(a.id)!.last_read_at ?? ""),
    );
  return started[0] ?? volumes.find((v) => !progress(v.id)?.finished) ?? volumes[0];
}

/** « 12 tomes », « 20 chapitres », ou « 5 tomes et chapitres » pour un mélange. */
export function countLabel(volumes: Pick<Volume, "kind">[]): string {
  const n = volumes.length;
  const chapters = volumes.filter((v) => v.kind === "chapter").length;
  if (n && chapters === n) return `${n} ${n > 1 ? "chapitres" : "chapitre"}`;
  if (chapters) return `${n} tomes et chapitres`;
  return `${n} ${n > 1 ? "tomes" : "tome"}`;
}
