import { useSyncExternalStore } from "react";
import { TABLES, type Series, type TableName, type Tables, type Volume } from "../domain/types";
import { compareVolumes } from "../domain/volumes";
import { db, pageRange, type Local } from "./db";

/**
 * Toute la bibliothèque (hors images) tient en mémoire ; IndexedDB en garde la copie
 * durable et la synchro n'est qu'un échange de lignes entre cette copie et le serveur.
 */
type Data = { [T in TableName]: Map<string, Local<Tables[T]>> };
type State = Data & {
  ready: boolean;
  /** Nombre de pages présentes sur l'appareil, par tome. */
  local: Map<string, number>;
};

let state: State = {
  ready: false,
  series: new Map(),
  volumes: new Map(),
  progress: new Map(),
  bookmarks: new Map(),
  days: new Map(),
  local: new Map(),
};
const listeners = new Set<() => void>();
let onWrite: () => void = () => {};

export const getState = () => state;
/** Une table, avec le type exact de ses lignes. */
export const rowsOf = <T extends TableName>(table: T) =>
  state[table] as unknown as Map<string, Local<Tables[T]>>;
export const onLocalWrite = (fn: () => void) => void (onWrite = fn);
export function useStore(): State {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getState);
}
function update(patch: Partial<State>): void {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export async function loadAll(): Promise<void> {
  const d = await db();
  const patch: Record<string, unknown> = {};
  for (const t of TABLES) {
    const rows = await d.getAll(t);
    patch[t] = new Map(rows.map((r) => [r.id, r]));
  }
  const local = new Map<string, number>();
  for (const [id] of await d.pageKeys()) local.set(id, (local.get(id) ?? 0) + 1);
  // Import interrompu : des pages sans tome. On rend la place.
  const known = patch.volumes as Data["volumes"];
  for (const id of local.keys()) {
    if (!known.has(id) || known.get(id)!.deleted) {
      await dropImages(id);
      local.delete(id);
    }
  }
  update({ ...(patch as Partial<State>), local, ready: true });
}

async function dropImages(id: string): Promise<void> {
  const d = await db();
  await Promise.all([
    d.delete("pages", pageRange(id)),
    d.delete("thumbs", id),
    d.delete("covers", id),
  ]);
}

/** Écrit des lignes venues du serveur (`dirty` absent) ou modifiées ici. */
export async function writeRows<T extends TableName>(table: T, rows: Local<Tables[T]>[]) {
  if (!rows.length) return;
  const map = new Map(rowsOf(table));
  for (const r of rows) map.set(r.id, r);
  update({ [table]: map });
  await (await db()).putAll(table, rows as never);
}

export function put<T extends TableName>(table: T, row: Omit<Tables[T], "updated_at">) {
  const full = { ...row, updated_at: new Date().toISOString(), dirty: true };
  const done = writeRows(table, [full as unknown as Local<Tables[T]>]);
  onWrite();
  return done;
}

export function patch<T extends TableName>(table: T, id: string, change: Partial<Tables[T]>) {
  const row = rowsOf(table).get(id);
  return row ? put(table, { ...row, ...change }) : Promise.resolve();
}

export function setLocalCount(id: string, n: number): void {
  const local = new Map(state.local);
  if (n) local.set(id, n);
  else local.delete(id);
  update({ local });
}

export async function forgetImages(id: string): Promise<void> {
  const d = await db();
  await d.delete("pages", pageRange(id));
  setLocalCount(id, 0);
}

export async function deleteVolumeLocally(id: string): Promise<void> {
  await patch("volumes", id, { deleted: true, in_cloud: false });
  for (const b of state.bookmarks.values())
    if (b.volume_id === id && !b.deleted) await patch("bookmarks", b.id, { deleted: true });
  await dropImages(id);
  setLocalCount(id, 0);
}

export async function wipeDevice(): Promise<void> {
  await (await db()).clearAll();
  await loadAll();
}

/* Lectures dérivées */
export const liveSeries = (s: State): Series[] => [...s.series.values()].filter((x) => !x.deleted);
export function volumesOf(s: State, seriesId: string): Volume[] {
  return [...s.volumes.values()]
    .filter((v) => v.series_id === seriesId && !v.deleted)
    .sort(compareVolumes);
}
export const isOffline = (s: State, v: Volume) => (s.local.get(v.id) ?? 0) >= v.page_count;
export function coverOf(s: State, series: Series): Volume | undefined {
  const chosen = series.cover_volume_id ? s.volumes.get(series.cover_volume_id) : undefined;
  return chosen && !chosen.deleted ? chosen : volumesOf(s, series.id)[0];
}
