// Format partagé du planning hebdomadaire (profiles.availability).
// Documenté dans docs/SPEC-AJUSTEMENTS-1.md §4 : [{ day, type, minutes }], day 1 = lundi.

export type SessionType = "strength" | "run" | "any";

export type DaySlot = {
  day: number; // 1 = lundi … 7 = dimanche
  type: SessionType;
  minutes: number;
};

export const PLANNING_MINUTES = [15, 20, 30, 45, 60] as const;

const SESSION_TYPES: readonly string[] = ["strength", "run", "any"];

function isDaySlot(value: unknown): value is DaySlot {
  if (typeof value !== "object" || value === null) return false;
  const slot = value as Record<string, unknown>;
  return (
    typeof slot.day === "number" &&
    Number.isInteger(slot.day) &&
    slot.day >= 1 &&
    slot.day <= 7 &&
    typeof slot.type === "string" &&
    SESSION_TYPES.includes(slot.type) &&
    typeof slot.minutes === "number" &&
    Number.isFinite(slot.minutes) &&
    slot.minutes > 0
  );
}

// Lit profiles.availability quel que soit son âge :
// - nouveau format : tableau de DaySlot (entrées invalides écartées, un seul slot par jour) ;
// - ancien format du lot 1 : { days: number[] (0 = lundi), duration_min } → type "any".
export function parseAvailability(raw: unknown): DaySlot[] {
  if (Array.isArray(raw)) {
    const slots: DaySlot[] = [];
    for (const entry of raw) {
      if (isDaySlot(entry) && !slots.some((s) => s.day === entry.day)) {
        slots.push({ day: entry.day, type: entry.type, minutes: entry.minutes });
      }
    }
    return slots.sort((a, b) => a.day - b.day);
  }

  if (typeof raw === "object" && raw !== null) {
    const legacy = raw as Record<string, unknown>;
    if (Array.isArray(legacy.days) && typeof legacy.duration_min === "number") {
      const minutes = legacy.duration_min;
      if (!Number.isFinite(minutes) || minutes <= 0) return [];
      return legacy.days
        .filter(
          (d): d is number => typeof d === "number" && Number.isInteger(d) && d >= 0 && d <= 6,
        )
        .map((d) => ({ day: d + 1, type: "any" as const, minutes }))
        .sort((a, b) => a.day - b.day);
    }
  }

  return [];
}
