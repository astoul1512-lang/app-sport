// La semaine en cours vue de l'accueil : jours prévus, faits, manqués, repos,
// et les deux jauges (renfo et cardio OMS).

import type { DaySlot } from "./planning";

export type WeekDayStatus = "done" | "planned" | "missed" | "rest";

export type WeekDay = {
  day: number; // 1 = lundi
  status: WeekDayStatus;
  planned?: DaySlot;
  isToday: boolean;
};

// today et doneDays en jours de semaine (1 = lundi … 7 = dimanche).
export function buildWeek(slots: DaySlot[], doneDays: number[], today: number): WeekDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const day = index + 1;
    const planned = slots.find((s) => s.day === day);
    const done = doneDays.includes(day);

    let status: WeekDayStatus = "rest";
    if (done) status = "done";
    else if (planned) status = day < today ? "missed" : "planned";

    return {
      day,
      status,
      ...(planned && { planned }),
      isToday: day === today,
    };
  });
}

export type NextSession = { slot: DaySlot; isToday: boolean };

// La séance du jour si elle reste à faire, sinon la prochaine de la semaine.
export function nextSession(
  slots: DaySlot[],
  doneDays: number[],
  today: number,
): NextSession | undefined {
  const slot = slots.find((s) => s.day >= today && !doneDays.includes(s.day));
  return slot && { slot, isToday: slot.day === today };
}

// Repères OMS 2020 (docs/SPEC.md) : ≥ 2 renfos et 150 min d'activité modérée par semaine.
export const STRENGTH_TARGET_SESSIONS = 2;
export const CARDIO_TARGET_MINUTES = 150;

export type DoneSession = {
  kind: "strength" | "run" | "activity";
  minutes: number;
};

export type Gauges = {
  strengthSessions: number;
  cardioMinutes: number;
};

export function computeGauges(done: DoneSession[]): Gauges {
  let strengthSessions = 0;
  let cardioMinutes = 0;
  for (const session of done) {
    if (session.kind === "strength") strengthSessions += 1;
    else if (Number.isFinite(session.minutes) && session.minutes > 0) {
      cardioMinutes += session.minutes;
    }
  }
  return { strengthSessions, cardioMinutes };
}
