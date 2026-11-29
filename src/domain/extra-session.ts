// Règles du moteur pour une séance ajoutée en plus du planning
// (docs/SPEC-AJUSTEMENTS-1.md §3).

export const ZONES = [
  "epaules",
  "bras",
  "poitrine",
  "dos",
  "ventre",
  "fessiers",
  "cuisses",
  "mollets",
] as const;

export type Zone = (typeof ZONES)[number];

// Ciblages proposés pour une séance ajoutée, et zones correspondantes.
export type Focus = "auto" | "upper" | "lower" | "core" | "full" | "hiit";

export const FOCUS_ZONES: Record<Exclude<Focus, "auto">, Zone[]> = {
  upper: ["epaules", "bras", "poitrine", "dos"],
  lower: ["fessiers", "cuisses", "mollets"],
  core: ["ventre"],
  full: [...ZONES],
  hiit: ["cuisses", "mollets", "ventre"],
};

// « Selon mon programme » : les zones les moins travaillées cette semaine,
// en évitant celles sollicitées dans les dernières 48 h. Si la règle des 48 h
// exclut tout, on la relâche plutôt que de ne rien proposer.
export function pickFocusZones({
  setsByZone,
  workedLast48h,
  count = 2,
}: {
  setsByZone: Partial<Record<Zone, number>>;
  workedLast48h: Zone[];
  count?: number;
}): Zone[] {
  const byLeastWorked = [...ZONES].sort((a, b) => (setsByZone[a] ?? 0) - (setsByZone[b] ?? 0));
  const rested = byLeastWorked.filter((zone) => !workedLast48h.includes(zone));
  return (rested.length > 0 ? rested : byLeastWorked).slice(0, count);
}

// Alerte (sans blocage) si la charge de la semaine dépasse de plus de 30 %
// celle de la semaine précédente (Nielsen 2014). Première semaine : pas de référence.
export function isLoadJumpTooHigh(previousWeekLoad: number, nextWeekLoad: number): boolean {
  if (!Number.isFinite(previousWeekLoad) || previousWeekLoad <= 0) return false;
  return nextWeekLoad > previousWeekLoad * 1.3;
}
