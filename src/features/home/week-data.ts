// Accès aux séances de la semaine en cours (table sessions).
// À la première visite de la semaine, le planning du profil est matérialisé
// en séances « planned » : les actions (changer, déplacer, passer) portent
// ensuite sur ces lignes.

import { dateForDay } from "../../domain/dates";
import { FOCUS_ZONES, type Focus, type Zone } from "../../domain/extra-session";
import type { DaySlot } from "../../domain/planning";
import { fr } from "../../i18n/fr";
import type { Database } from "../../lib/database.types";
import { supabase } from "../../lib/supabase";

export type SessionRow = Database["public"]["Tables"]["sessions"]["Row"];

export function zonesOfRow(row: SessionRow): Zone[] {
  if (row.focus !== null && row.focus in FOCUS_ZONES) {
    return FOCUS_ZONES[row.focus as Exclude<Focus, "auto">];
  }
  return [];
}

// Zones sollicitées dans les dernières 48 h, d'après le ciblage des séances
// faites. Sert à la règle des 48 h du générateur et de « selon mon programme ».
export function workedZonesLast48h(rows: SessionRow[]): Zone[] {
  const limit = Date.now() - 48 * 60 * 60 * 1000;
  const zones = new Set<Zone>();
  for (const row of rows) {
    if (row.completed_at === null || Date.parse(row.completed_at) < limit) continue;
    for (const zone of zonesOfRow(row)) zones.add(zone);
  }
  return [...zones];
}

export function sessionTitle(kind: string): string {
  if (kind === "strength" || kind === "run" || kind === "any") return fr.planning.types[kind];
  return fr.commun.declarerActivite;
}

export async function fetchWeekSessions(mondayIso: string): Promise<SessionRow[] | null> {
  const { data, error } = await supabase
    .from("sessions")
    .select("*")
    .gte("planned_on", mondayIso)
    .lte("planned_on", dateForDay(mondayIso, 7))
    .order("planned_on");
  return error ? null : data;
}

// Matérialise la semaine si aucune séance planifiée n'existe encore.
// Rend la liste à jour (ou null en cas d'erreur réseau).
export async function ensureWeekPlanned(
  userId: string,
  slots: DaySlot[],
  mondayIso: string,
): Promise<SessionRow[] | null> {
  const existing = await fetchWeekSessions(mondayIso);
  if (existing === null) return null;
  if (existing.some((s) => s.origin === "planned") || slots.length === 0) return existing;

  const { error } = await supabase.from("sessions").insert(
    slots.map((slot) => ({
      user_id: userId,
      kind: slot.type,
      title: sessionTitle(slot.type),
      planned_on: dateForDay(mondayIso, slot.day),
      duration_s: slot.minutes * 60,
      origin: "planned",
    })),
  );
  if (error) return null;
  return fetchWeekSessions(mondayIso);
}
