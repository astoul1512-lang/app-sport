import { useSyncExternalStore } from "react";
import { planSlices } from "../domain/slices";
import type { Volume } from "../domain/types";
import { volumeLabel } from "../domain/volumes";
import { deleteVolume, uploadVolume } from "./cloud";
import { renderPages } from "./render";
import { getSettings } from "./settings";
import { openStored } from "./source";
import { getState, isOffline, patch, put, setLocalCount } from "./store";
import { getSync } from "./sync";

/**
 * Remet en page les tomes importés avant le découpage des images collées.
 * Le nouveau tome est entièrement prêt (et en ligne, si l'ancien l'était) avant que
 * l'ancien disparaisse : une interruption ne perd rien et reprend au prochain passage.
 */
let current: string | null = null;
const listeners = new Set<() => void>();
const show = (text: string | null) => {
  current = text;
  listeners.forEach((l) => l());
};
export const useRepair = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => current,
  );

const slicesOf = (v: Volume) => planSlices(v.pages.map(([w, h]) => [w, h] as const));

/** Toujours le même identifiant pour le même tome : deux appareils font le même travail, pas deux copies. */
async function nextId(id: string): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${id}:pages`));
  const hex = [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

let running = false;
export async function repairVolumes(): Promise<void> {
  if (running) return;
  running = true;
  try {
    for (const v of [...getState().volumes.values()]) {
      if (v.deleted || slicesOf(v).length === v.page_count) continue;
      // Jamais sous les yeux du lecteur.
      if (location.hash.includes(v.id)) continue;
      const online = v.in_cloud && !!getSync().session && navigator.onLine;
      if (!isOffline(getState(), v) && !online) continue;
      if (v.in_cloud && !online) continue;
      try {
        await repair(v);
      } catch (e) {
        console.warn("Remise en page reportée", e);
      }
    }
  } finally {
    running = false;
    show(null);
  }
}

async function repair(v: Volume): Promise<void> {
  const id = await nextId(v.id);
  const label = volumeLabel(v).toLowerCase();
  if (!getState().volumes.has(id)) {
    const { quality } = getSettings();
    const source = await openStored(v, quality);
    show(`Remise en page du ${label}`);
    const made = await renderPages(id, source, quality, (done, total) =>
      show(`Remise en page du ${label}, ${done} sur ${total}`),
    );
    const { updated_at: _, ...rest } = v;
    await put("volumes", { ...rest, ...made, id, page_count: made.pages.length, in_cloud: false });
    setLocalCount(id, made.pages.length);
  }
  if (v.in_cloud && !getState().volumes.get(id)!.in_cloud) {
    await uploadVolume(id);
    if (!getState().volumes.get(id)!.in_cloud) return;
  }

  // Page, marque-pages et couverture suivent le nouveau découpage.
  const slices = slicesOf(v);
  const moved = (page: number) =>
    Math.max(
      0,
      slices.findIndex((s) => s.src === page),
    );
  const { progress, bookmarks, series } = getState();
  const p = progress.get(v.id);
  if (p && !progress.has(id)) await put("progress", { ...p, id, page: moved(p.page) });
  for (const b of bookmarks.values())
    if (b.volume_id === v.id && !b.deleted)
      await patch("bookmarks", b.id, { volume_id: id, page: moved(b.page) });
  if (series.get(v.series_id)?.cover_volume_id === v.id)
    await patch("series", v.series_id, { cover_volume_id: id });
  await deleteVolume(v.id);
}
