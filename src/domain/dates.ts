// Dates de la semaine en cours, en heure locale (le planning est local :
// une séance du mardi reste le mardi, quel que soit le fuseau).

export function isoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// 1 = lundi … 7 = dimanche (getDay() met dimanche à 0).
export function weekdayNumber(date: Date): number {
  return date.getDay() === 0 ? 7 : date.getDay();
}

export function mondayOf(date: Date): string {
  const monday = new Date(date);
  monday.setDate(date.getDate() - (weekdayNumber(date) - 1));
  return isoDate(monday);
}

export function addDaysIso(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

export function dateForDay(mondayIso: string, day: number): string {
  const [y, m, d] = mondayIso.split("-").map(Number);
  const date = new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() + day - 1);
  return isoDate(date);
}
