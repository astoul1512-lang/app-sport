import type { ReadingDay } from "./types";

export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export type DayTotal = { day: string; seconds: number; pages: number };

function totals(days: ReadingDay[]): Map<string, DayTotal> {
  const map = new Map<string, DayTotal>();
  for (const d of days) {
    const t = map.get(d.day) ?? { day: d.day, seconds: 0, pages: 0 };
    t.seconds += d.seconds;
    t.pages += d.pages;
    map.set(d.day, t);
  }
  return map;
}

/** Les `count` derniers jours, aujourd'hui compris, jours sans lecture inclus. */
export function lastDays(days: ReadingDay[], today: Date, count: number): DayTotal[] {
  const map = totals(days);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - (count - 1 - i));
    const key = dayKey(d);
    return map.get(key) ?? { day: key, seconds: 0, pages: 0 };
  });
}

/** Jours de lecture d'affilée. La journée en cours ne casse pas la série tant qu'elle n'est pas finie. */
export function streak(days: ReadingDay[], today: Date): number {
  const read = new Set(days.filter((d) => d.pages > 0).map((d) => d.day));
  let n = 0;
  for (let i = 0; ; i++) {
    const key = dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - i));
    if (read.has(key)) n++;
    else if (i > 0) return n;
  }
}
