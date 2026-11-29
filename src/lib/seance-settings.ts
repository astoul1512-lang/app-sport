// Réglages de séance rangés dans profiles.settings.seance (jsonb),
// avec des valeurs sûres par défaut.

import type { BeepVolume } from "./audio";

export type SeanceSettings = {
  voice: boolean;
  volume: BeepVolume;
  prepSeconds: number; // décompte avant le premier exercice (5 à 15 s)
};

export const DEFAULT_SEANCE_SETTINGS: SeanceSettings = {
  voice: true,
  volume: "fort",
  prepSeconds: 10,
};

export function readSeanceSettings(settings: unknown): SeanceSettings {
  const root =
    typeof settings === "object" && settings !== null ? (settings as Record<string, unknown>) : {};
  const raw =
    typeof root.seance === "object" && root.seance !== null
      ? (root.seance as Record<string, unknown>)
      : {};
  return {
    voice: typeof raw.voice === "boolean" ? raw.voice : DEFAULT_SEANCE_SETTINGS.voice,
    volume:
      raw.volume === "coupe" || raw.volume === "moyen" || raw.volume === "fort"
        ? raw.volume
        : DEFAULT_SEANCE_SETTINGS.volume,
    prepSeconds:
      raw.prepSeconds === 5 || raw.prepSeconds === 10 || raw.prepSeconds === 15
        ? raw.prepSeconds
        : DEFAULT_SEANCE_SETTINGS.prepSeconds,
  };
}
