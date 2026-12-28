import { useSyncExternalStore } from "react";
import type { Volume } from "../domain/types";
import { db, getMeta, localPageNumbers, setMeta, toBlob, toStored } from "./db";
import { getSettings } from "./settings";
import {
  deleteVolumeLocally,
  forgetImages,
  getState,
  isOffline,
  patch,
  setLocalCount,
} from "./store";
import { BUCKET, supabase } from "./supabase";
import { getSync, syncNow } from "./sync";

/** Offre gratuite Supabase : 1 Go. On s'arrête un peu avant. */
export const CLOUD_LIMIT = 950e6;

export type Transfer = { kind: "up" | "down"; done: number; total: number };
type CloudState = { transfers: Map<string, Transfer>; full: boolean; failed: Set<string> };
let state: CloudState = { transfers: new Map(), full: false, failed: new Set() };
const listeners = new Set<() => void>();
function set(p: Partial<CloudState>) {
  state = { ...state, ...p };
  listeners.forEach((l) => l());
}
export function useCloud(): CloudState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
function setTransfer(id: string, t: Transfer | null) {
  const transfers = new Map(state.transfers);
  if (t) transfers.set(id, t);
  else transfers.delete(id);
  set({ transfers });
}
function setFailed(id: string, failed: boolean) {
  const next = new Set(state.failed);
  if (failed) next.add(id);
  else next.delete(id);
  set({ failed: next });
}

const uid = () => getSync().session?.user.id;
const pagePath = (u: string, v: Volume, n: number) =>
  `${u}/${v.id}/${String(n + 1).padStart(4, "0")}.${v.ext}`;
const files = () => supabase.storage.from(BUCKET);

export const cloudBytes = () =>
  [...getState().volumes.values()].reduce(
    (n, v) => n + (v.in_cloud && !v.deleted ? v.bytes : 0),
    0,
  );

async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const run = async () => {
    while (i < items.length) await work(items[i++]!);
  };
  await Promise.all(Array.from({ length: size }, run));
}

async function send(path: string, data: ArrayBuffer, type: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    const { error } = await files().upload(path, data, {
      contentType: type,
      upsert: true,
      cacheControl: "31536000",
    });
    if (!error) return;
    if (attempt === 2) throw new Error(error.message);
    await new Promise((r) => setTimeout(r, 800 * 2 ** attempt));
  }
}

async function fetchFile(path: string): Promise<Blob> {
  const { data, error } = await files().download(path);
  if (error) throw new Error(error.message);
  return data;
}

/* Envoi */
export async function uploadVolume(id: string): Promise<void> {
  const u = uid();
  const v = getState().volumes.get(id);
  if (!u || !v || v.deleted || v.in_cloud || state.transfers.has(id) || !isOffline(getState(), v))
    return;
  if (cloudBytes() + v.bytes > CLOUD_LIMIT) return set({ full: true });
  set({ full: false });
  setFailed(id, false);
  const key = `envoi:${id}`;
  const sent = new Set((await getMeta<number[]>(key)) ?? []);
  setTransfer(id, { kind: "up", done: sent.size, total: v.page_count });
  try {
    const d = await db();
    const todo = Array.from({ length: v.page_count }, (_, n) => n).filter((n) => !sent.has(n));
    await pool(todo, 4, async (n) => {
      if (getState().volumes.get(id)?.deleted) return;
      const page = await d.get("pages", [id, n]);
      if (!page) throw new Error(`page ${n + 1} absente de l'appareil`);
      await send(pagePath(u, v, n), page.d, page.t);
      sent.add(n);
      setTransfer(id, { kind: "up", done: sent.size, total: v.page_count });
      if (sent.size % 10 === 0) await setMeta(key, [...sent]);
    });
    const thumbs = await d.get("thumbs", id);
    if (thumbs) await send(`${u}/${id}/thumbs.bin`, thumbs.d, "application/octet-stream");
    const cover = await d.get("covers", id);
    if (cover) await send(`${u}/${id}/cover`, cover.d, cover.t);
    await d.delete("meta", key);
    if (getState().volumes.get(id)?.deleted) await trash(id);
    else await patch("volumes", id, { in_cloud: true });
  } catch (e) {
    console.warn("Envoi interrompu", e);
    await setMeta(key, [...sent]);
    setFailed(id, true);
  } finally {
    setTransfer(id, null);
  }
}

let uploading = false;
/** Envoie un par un les tomes qui ne sont que sur cet appareil. */
export async function uploadPending(): Promise<void> {
  if (uploading || !uid() || !navigator.onLine || !getSettings().autoUpload) return;
  if (getSync().status === "other-account") return;
  uploading = true;
  try {
    const waiting = [...getState().volumes.values()].filter(
      (v) => !v.in_cloud && !v.deleted && isOffline(getState(), v),
    );
    for (const v of waiting) await uploadVolume(v.id);
  } finally {
    uploading = false;
  }
}

/* Réception */
export async function downloadVolume(id: string): Promise<void> {
  const u = uid();
  const v = getState().volumes.get(id);
  if (!u || !v || !v.in_cloud || state.transfers.has(id)) return;
  setFailed(id, false);
  const have = await localPageNumbers(id);
  setTransfer(id, { kind: "down", done: have.size, total: v.page_count });
  try {
    const d = await db();
    const todo = Array.from({ length: v.page_count }, (_, n) => n).filter((n) => !have.has(n));
    await pool(todo, 4, async (n) => {
      await d.put("pages", await toStored(await fetchFile(pagePath(u, v, n))), [id, n]);
      have.add(n);
      setTransfer(id, { kind: "down", done: have.size, total: v.page_count });
    });
  } catch (e) {
    console.warn("Téléchargement interrompu", e);
    setFailed(id, true);
  } finally {
    setLocalCount(id, (await localPageNumbers(id)).size);
    setTransfer(id, null);
  }
}

/** Une page : d'abord l'appareil, sinon le serveur (et on la garde si le réglage le veut). */
export async function loadPage(v: Volume, n: number): Promise<Blob> {
  const d = await db();
  const own = await d.get("pages", [v.id, n]);
  if (own) return toBlob(own);
  const u = uid();
  if (!v.in_cloud) throw new Error("Cette page n'est pas sur cet appareil.");
  if (!u)
    throw new Error(
      getSync().account
        ? "Connexion au serveur en attente. Réessaie dans un instant."
        : "Connecte-toi pour charger cette page.",
    );
  const blob = await fetchFile(pagePath(u, v, n));
  if (getSettings().keepRead) {
    try {
      await d.put("pages", await toStored(blob), [v.id, n]);
      setLocalCount(v.id, (await localPageNumbers(v.id)).size);
    } catch {
      // Appareil plein : la page s'affiche quand même.
    }
  }
  return blob;
}

export async function loadExtra(kind: "covers" | "thumbs", v: Volume): Promise<Blob | null> {
  const d = await db();
  const own = await d.get(kind, v.id);
  if (own) return toBlob(own);
  const u = uid();
  if (!u || !v.in_cloud) return null;
  const blob = await fetchFile(`${u}/${v.id}/${kind === "covers" ? "cover" : "thumbs.bin"}`);
  await d.put(kind, await toStored(blob), v.id);
  return blob;
}

/* Suppression : faite en ligne tout de suite, ou dès le retour du réseau. */
async function trash(id: string): Promise<void> {
  const list = (await getMeta<string[]>("corbeille")) ?? [];
  if (!list.includes(id)) await setMeta("corbeille", [...list, id]);
  await emptyTrash();
}

export async function emptyTrash(): Promise<void> {
  const u = uid();
  if (!u || !navigator.onLine) return;
  for (const id of (await getMeta<string[]>("corbeille")) ?? []) {
    for (;;) {
      const { data, error } = await files().list(`${u}/${id}`, { limit: 100 });
      if (error) return;
      if (!data.length) break;
      const gone = await files().remove(data.map((f) => `${u}/${id}/${f.name}`));
      if (gone.error || !gone.data.length) return;
    }
    const rest = (await getMeta<string[]>("corbeille")) ?? [];
    await setMeta(
      "corbeille",
      rest.filter((x) => x !== id),
    );
  }
}

export async function deleteVolume(id: string): Promise<void> {
  await deleteVolumeLocally(id);
  await trash(id);
}

/** Retire les pages de l'appareil, seulement si la copie en ligne est complète. */
export async function freeVolume(id: string): Promise<void> {
  if (getState().volumes.get(id)?.in_cloud) await forgetImages(id);
}

export async function signOut(): Promise<void> {
  await syncNow();
  await supabase.auth.signOut({ scope: "local" });
}
