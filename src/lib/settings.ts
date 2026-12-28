import { useSyncExternalStore } from "react";
import type { Fit } from "../domain/spreads";
import type { Direction } from "../domain/types";

export type Settings = {
  /** auto : une page, deux sur grand écran, défilement sur un téléphone à l'horizontale. */
  layout: "auto" | "single" | "double" | "scroll";
  /** Passer au tome suivant sans écran intermédiaire. */
  chain: boolean;
  fit: Fit;
  crop: boolean;
  background: "noir" | "gris" | "blanc";
  brightness: number;
  contrast: number;
  warmth: number;
  invert: boolean;
  stripWidth: number;
  stripGap: number;
  scrollSpeed: number;
  swapTaps: boolean;
  animate: boolean;
  keepAwake: boolean;
  defaultDirection: Direction;
  quality: "light" | "standard" | "max";
  autoUpload: boolean;
  keepRead: boolean;
};

export const DEFAULTS: Settings = {
  layout: "auto",
  chain: true,
  fit: "page",
  crop: false,
  background: "noir",
  brightness: 100,
  contrast: 100,
  warmth: 0,
  invert: false,
  stripWidth: 720,
  stripGap: 0,
  scrollSpeed: 80,
  swapTaps: false,
  animate: true,
  keepAwake: true,
  defaultDirection: "rtl",
  quality: "standard",
  autoUpload: true,
  keepRead: true,
};

const KEY = "tanko-reglages";
function read(): Settings {
  try {
    return { ...DEFAULTS, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Settings>) };
  } catch {
    return DEFAULTS;
  }
}

let current = read();
const listeners = new Set<() => void>();

export const getSettings = () => current;
export function setSettings(patch: Partial<Settings>): void {
  current = { ...current, ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Navigation privée : le réglage vaut pour cette visite.
  }
  listeners.forEach((l) => l());
}
export function useSettings(): Settings {
  return useSyncExternalStore((l) => {
    listeners.add(l);
    return () => listeners.delete(l);
  }, getSettings);
}
