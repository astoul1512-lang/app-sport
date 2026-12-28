import { useSyncExternalStore } from "react";
import { detectMargins } from "../domain/crop";
import { parseFilename, titleKey } from "../domain/filename";
import { packBlobs } from "../domain/pack";
import type { PageInfo, VolumeKind } from "../domain/types";
import { uploadPending } from "./cloud";
import { db, toStored } from "./db";
import { getSettings } from "./settings";
import { openSource, PasswordNeeded } from "./source";
import { getState, liveSeries, put, setLocalCount } from "./store";
import { holdAwake } from "./wake";

export type ImportItem = {
  id: string;
  file: File;
  series: string;
  kind: VolumeKind;
  number: number | null;
  hash: string;
  duplicate: boolean;
  status: "draft" | "waiting" | "running" | "done" | "error" | "password";
  password?: string;
  done: number;
  total: number;
  error?: string;
};

let items: ImportItem[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());
export function useImports(): ImportItem[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => items,
  );
}
export function editImport(id: string, p: Partial<ImportItem>): void {
  items = items.map((i) => (i.id === id ? { ...i, ...p } : i));
  emit();
}
export function removeImport(id: string): void {
  items = items.filter((i) => i.id !== id || i.status === "running");
  emit();
}
export function clearFinished(): void {
  items = items.filter((i) => i.status !== "done");
  emit();
}

async function fingerprint(file: File): Promise<string> {
  const half = 1 << 19;
  const parts = await new Blob([
    file.slice(0, half),
    file.slice(Math.max(0, file.size - half)),
    String(file.size),
  ]).arrayBuffer();
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", parts));
  return [...hash.slice(0, 16)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function addFiles(files: File[]): Promise<void> {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true }));
  for (const file of sorted) {
    const hash = await fingerprint(file);
    if (items.some((i) => i.hash === hash && i.status !== "done")) continue;
    const guess = parseFilename(file.name);
    // Même série déjà en bibliothèque : on reprend son titre exact.
    const known = liveSeries(getState()).find((s) => titleKey(s.title) === titleKey(guess.series));
    items = [
      ...items,
      {
        ...guess,
        id: crypto.randomUUID(),
        file,
        hash,
        series: known?.title ?? guess.series,
        duplicate: [...getState().volumes.values()].some(
          (v) => !v.deleted && v.source_hash === hash,
        ),
        status: "draft",
        done: 0,
        total: 0,
      },
    ];
    emit();
  }
}

export function startImports(): void {
  items = items.map((i) => (i.status === "draft" ? { ...i, status: "waiting" } : i));
  emit();
  void work();
}
export function retryImport(id: string, password?: string): void {
  editImport(id, { status: "waiting", done: 0, ...(password ? { password } : {}) });
  void work();
}

let working = false;
async function work(): Promise<void> {
  if (working) return;
  working = true;
  const release = holdAwake();
  void navigator.storage?.persist?.();
  try {
    for (;;) {
      const next = items.find((i) => i.status === "waiting");
      if (!next) break;
      editImport(next.id, { status: "running" });
      try {
        await importOne(next);
        editImport(next.id, { status: "done" });
      } catch (e) {
        await cleanup(next.id);
        if (e instanceof PasswordNeeded) editImport(next.id, { status: "password" });
        else
          editImport(next.id, {
            status: "error",
            error:
              e instanceof Error && e.name === "QuotaExceededError"
                ? "Plus de place sur cet appareil. Libère des tomes déjà en ligne, puis réessaie."
                : e instanceof Error
                  ? e.message
                  : "Import impossible.",
          });
      }
    }
  } finally {
    working = false;
    release();
  }
  void uploadPending();
}

async function cleanup(id: string): Promise<void> {
  const d = await db();
  await d.delete("pages", IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]));
}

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

async function importOne(item: ImportItem): Promise<void> {
  const { quality, defaultDirection } = getSettings();
  const source = await openSource(item.file, quality, item.password);
  const d = await db();
  const canvas = document.createElement("canvas");
  const pages: PageInfo[] = [];
  const thumbs: Uint8Array[] = [];
  let bytes = 0;
  let type = "image/webp";
  try {
    for (let n = 0; n < source.count; n++) {
      if (!items.some((i) => i.id === item.id)) return;
      await source.draw(n, canvas);
      let blob = await encode(canvas, type, QUALITY[quality]);
      if (blob.type !== type) {
        // Safari ne sait pas écrire de WebP : JPEG pour tout le tome.
        type = "image/jpeg";
        blob = await encode(canvas, type, QUALITY[quality]);
      }
      await d.put("pages", await toStored(blob), [item.id, n]);
      bytes += blob.size;

      const small = shrink(canvas, 400);
      const px = small.getContext("2d")!.getImageData(0, 0, small.width, small.height);
      const margins = detectMargins(px.data, small.width, small.height);
      pages.push([canvas.width, canvas.height, ...margins].map((x) => +x.toFixed(4)) as PageInfo);

      const thumb = await encode(shrink(small, 140, 280), "image/jpeg", 0.7);
      thumbs.push(new Uint8Array(await thumb.arrayBuffer()));
      if (n === 0) {
        const cover = await encode(shrink(canvas, 480, 960), "image/jpeg", 0.82);
        await d.put("covers", await toStored(cover), item.id);
      }
      editImport(item.id, { done: n + 1, total: source.count });
    }
  } finally {
    canvas.width = canvas.height = 0;
    await source.close();
  }
  const packed = packBlobs(thumbs);
  await d.put(
    "thumbs",
    { d: packed.buffer as ArrayBuffer, t: "application/octet-stream" },
    item.id,
  );

  // Relire la saisie : elle a pu être corrigée pendant l'attente.
  const now = items.find((i) => i.id === item.id) ?? item;
  const title = now.series.trim() || "Sans titre";
  const created_at = new Date().toISOString();
  let series = liveSeries(getState()).find((s) => titleKey(s.title) === titleKey(title));
  if (!series) {
    const strips = pages.filter((p) => p[1] / p[0] > 2.2).length > pages.length / 2;
    series = {
      id: crypto.randomUUID(),
      title,
      author: "",
      description: "",
      tags: [],
      direction: strips ? "webtoon" : defaultDirection,
      favorite: false,
      cover_volume_id: null,
      created_at,
      updated_at: created_at,
      deleted: false,
    };
    await put("series", series);
  }
  await put("volumes", {
    id: item.id,
    series_id: series.id,
    title: now.number === null ? now.file.name.replace(/\.[^.]+$/, "") : "",
    kind: now.kind,
    number: now.number,
    page_count: pages.length,
    pages,
    bytes,
    ext: type === "image/webp" ? "webp" : "jpg",
    source_hash: item.hash,
    shift_spreads: false,
    in_cloud: false,
    created_at,
    deleted: false,
  });
  setLocalCount(item.id, pages.length);
}
