// Accès aux séances de la semaine en cours (table sessions).
// À la première visite de la semaine, le planning du profil est matérialisé
// en séances « planned » : les actions (changer, déplacer, passer) portent
// ensuite sur ces lignes.

import { dateForDay } from "../../domain/dates";
import type { DaySlot } from "../../domain/planning";
import { fr } from "../../i18n/fr";
import type { Database } from "../../lib/database.types";
import { supabase } from "../../lib/supabase";

export type SessionRow = Database["public"]["Tables"]["sessions"]["Row"];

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
