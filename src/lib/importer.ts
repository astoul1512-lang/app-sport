import { useSyncExternalStore } from "react";
import { parseFilename, titleKey } from "../domain/filename";
import type { VolumeKind } from "../domain/types";
import { uploadPending } from "./cloud";
import { db } from "./db";
import { renderPages } from "./render";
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

async function importOne(item: ImportItem): Promise<void> {
  const { quality, defaultDirection } = getSettings();
  const source = await openSource(item.file, quality, item.password);
  const made = await renderPages(item.id, source, quality, (done, total) =>
    editImport(item.id, { done, total }),
  );
  const { pages } = made;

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
    bytes: made.bytes,
    ext: made.ext,
    source_hash: item.hash,
    shift_spreads: false,
    in_cloud: false,
    created_at,
    deleted: false,
  });
  setLocalCount(item.id, pages.length);
}
