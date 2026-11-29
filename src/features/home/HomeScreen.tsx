// Accueil (docs/SPEC-AJUSTEMENTS-1.md §1) : la semaine en cours, la carte
// « Séance du jour » et ses actions, les jauges OMS, l'ajout de séance,
// et les trois bulles d'aide à l'arrivée depuis l'onboarding.

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { dateForDay, mondayOf, weekdayNumber } from "../../domain/dates";
import { parseAvailability } from "../../domain/planning";
import {
  CARDIO_TARGET_MINUTES,
  computeGauges,
  STRENGTH_TARGET_SESSIONS,
  type DoneSession,
} from "../../domain/week";
import { fr } from "../../i18n/fr";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";
import { ensureWeekPlanned, sessionTitle, workedZonesLast48h, type SessionRow } from "./week-data";
import type { SessionLaunch } from "../seance/SessionScreen";

const t = fr.accueil;

type DayStatus = keyof typeof t.statuts;

// L'ordre de rotation du bouton « Changer de type ».
const KIND_CYCLE: Record<string, "strength" | "run" | "any"> = {
  strength: "run",
  run: "any",
  any: "strength",
};

function gaugeInput(rows: SessionRow[]): DoneSession[] {
  return rows
    .filter((r) => r.completed_at !== null)
    .map((r) => ({
      // Une séance « au choix » terminée compte comme du renforcement.
      kind: r.kind === "run" ? "run" : r.kind === "activity" ? "activity" : "strength",
      minutes: Math.round((r.duration_s ?? 0) / 60),
    }));
}

export function HomeScreen() {
  const { session, profile } = useAuth();
  const navigate = useNavigate();

  const [rows, setRows] = useState<SessionRow[]>();
  const [loadError, setLoadError] = useState(false);
  const [message, setMessage] = useState<string>();
  const [moving, setMoving] = useState(false);
  // Les bulles d'aide s'affichent une fois, à l'arrivée depuis l'onboarding.
  const [aideStep, setAideStep] = useState<number | undefined>(() =>
    sessionStorage.getItem("app-sport.bienvenue") === "1" ? 0 : undefined,
  );
  useEffect(() => {
    sessionStorage.removeItem("app-sport.bienvenue");
  }, []);

  const today = new Date();
  const monday = mondayOf(today);
  const todayNum = weekdayNumber(today);
  const availability = profile?.availability;

  // La semaine se recharge quand la session, le planning ou la semaine changent,
  // et après chaque action (reloadKey).
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    let cancelled = false;
    async function run() {
      if (!session) return;
      const result = await ensureWeekPlanned(
        session.user.id,
        parseAvailability(availability),
        monday,
      );
      if (cancelled) return;
      // null = erreur réseau : on l'affiche, plutôt que de faire croire
      // à une semaine vide (« Rien de prévu »).
      setLoadError(result === null);
      if (result !== null) setRows(result);
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, [session, availability, monday, reloadKey]);

  function reload() {
    setReloadKey((key) => key + 1);
  }

  const prenom = profile?.display_name?.trim();

  function dayStatus(day: number): DayStatus {
    const date = dateForDay(monday, day);
    const dayRows = (rows ?? []).filter((r) => r.planned_on === date);
    if (dayRows.some((r) => r.completed_at !== null)) return "done";
    if (dayRows.some((r) => r.completed_at === null && r.skipped_at === null)) {
      return day < todayNum ? "missed" : "planned";
    }
    if (dayRows.some((r) => r.skipped_at !== null)) return "skipped";
    return "rest";
  }

  const next = (rows ?? [])
    .filter(
      (r) =>
        r.origin !== null &&
        r.kind !== "activity" &&
        r.completed_at === null &&
        r.skipped_at === null &&
        r.planned_on !== null &&
        r.planned_on >= dateForDay(monday, todayNum),
    )
    .sort((a, b) => (a.planned_on ?? "").localeCompare(b.planned_on ?? ""))[0];
  const nextIsToday = next?.planned_on === dateForDay(monday, todayNum);
  const nextDayName = next?.planned_on
    ? fr.onboarding.etape4.joursListe[
        Math.round((Date.parse(next.planned_on) - Date.parse(monday)) / (24 * 60 * 60 * 1000))
      ]
    : undefined;

  // Chaque action le dit clairement si l'enregistrement échoue (hors
  // connexion…) au lieu de faire comme si tout avait marché.
  async function changeKind() {
    if (!next) return;
    const kind = KIND_CYCLE[next.kind] ?? "strength";
    const { error } = await supabase
      .from("sessions")
      .update({ kind, title: sessionTitle(kind) })
      .eq("id", next.id);
    if (error) {
      setMessage(t.erreurAction);
      return;
    }
    setMessage(undefined);
    reload();
  }

  async function moveTo(day: number) {
    if (!next) return;
    setMoving(false);
    const { error } = await supabase
      .from("sessions")
      .update({ planned_on: dateForDay(monday, day) })
      .eq("id", next.id);
    if (error) {
      setMessage(t.erreurAction);
      return;
    }
    setMessage(undefined);
    reload();
  }

  // « Démarrer » : séance maison générée tout de suite ; la course attend son lot.
  function startSession() {
    if (!next) return;
    if (next.kind === "run") {
      setMessage(fr.commun.bientotDisponible);
      return;
    }
    const launch: SessionLaunch = {
      minutes: Math.min(60, Math.max(5, Math.round((next.duration_s ?? 1800) / 60))),
      focus:
        next.focus !== null && next.focus in fr.seanceAjout.ciblages
          ? (next.focus as SessionLaunch["focus"])
          : "auto",
      intensity: "normale",
      sessionId: next.id,
      forbiddenZones48h: workedZonesLast48h(rows ?? []),
    };
    void navigate("/seance", { state: launch });
  }

  async function skip() {
    if (!next) return;
    const { error } = await supabase
      .from("sessions")
      .update({ skipped_at: new Date().toISOString() })
      .eq("id", next.id);
    if (error) {
      setMessage(t.erreurAction);
      return;
    }
    setMessage(t.passee);
    reload();
  }

  const gauges = computeGauges(gaugeInput(rows ?? []));
  const zoneLabels = (profile?.priority_zones ?? [])
    .filter(
      (z): z is keyof typeof fr.onboarding.etape2.zonesListe =>
        z in fr.onboarding.etape2.zonesListe,
    )
    .map((z) => fr.onboarding.etape2.zonesListe[z]);

  return (
    <main className="ecran">
      <h1>{prenom ? t.bonjour(prenom) : t.bonjourSansPrenom}</h1>

      {loadError && (
        <p className="formulaire__erreur" role="alert">
          {t.erreurChargement}
        </p>
      )}

      {!loadError && (
        <>
          <section className="reglages__section" aria-label={t.semaine}>
            <h2>{t.semaine}</h2>
            <div className="semaine">
              {Array.from({ length: 7 }, (_, index) => {
                const day = index + 1;
                const status = dayStatus(day);
                return (
                  <div
                    key={day}
                    className={`semaine__jour semaine__jour--${status}${
                      day === todayNum ? " semaine__jour--aujourdhui" : ""
                    }`}
                  >
                    <span aria-hidden="true">{t.joursCourts[index]}</span>
                    <span className="visually-hidden">
                      {fr.onboarding.etape4.joursListe[index]} : {t.statuts[status]}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="seance-carte" aria-label={t.seanceDuJour}>
            {rows === undefined ? (
              <p role="status">{fr.commun.chargement}</p>
            ) : next ? (
              <>
                <h2>{nextIsToday ? t.seanceDuJour : t.prochaineSeance(nextDayName ?? "")}</h2>
                <p className="seance-carte__type">
                  {sessionTitle(next.kind)} · {Math.round((next.duration_s ?? 0) / 60)} min
                </p>
                {next.kind !== "run" && zoneLabels.length > 0 && (
                  <p className="champ__aide">{zoneLabels.join(" · ")}</p>
                )}
                {message && <p role="status">{message}</p>}
                <div className="seance-carte__actions">
                  <button className="bouton" type="button" onClick={startSession}>
                    {t.demarrer}
                  </button>
                  <button
                    className="bouton bouton--secondaire"
                    type="button"
                    onClick={() => void changeKind()}
                  >
                    {t.changerType}
                  </button>
                  <button
                    className="bouton bouton--secondaire"
                    type="button"
                    onClick={() => setMoving(!moving)}
                  >
                    {t.deplacer}
                  </button>
                  <button
                    className="bouton bouton--secondaire"
                    type="button"
                    onClick={() => void skip()}
                  >
                    {t.passer}
                  </button>
                </div>
                {moving && (
                  <div className="champ">
                    <p className="champ__label">{t.deplacerVers}</p>
                    <div className="chips">
                      {Array.from({ length: 7 }, (_, index) => index + 1)
                        .filter((day) => {
                          const date = dateForDay(monday, day);
                          return date >= dateForDay(monday, todayNum) && date !== next.planned_on;
                        })
                        .map((day) => (
                          <button
                            key={day}
                            type="button"
                            className="chip"
                            onClick={() => void moveTo(day)}
                          >
                            {fr.onboarding.etape4.joursListe[day - 1]}
                          </button>
                        ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <h2>{t.seanceDuJour}</h2>
                <p className="app__accroche">{t.aucuneSeance}</p>
                {message && <p role="status">{message}</p>}
              </>
            )}
          </section>
        </>
      )}

      <Link className="bouton" to="/ajouter-seance">
        {fr.commun.ajouterSeance}
      </Link>

      {!loadError && (
        <section className="reglages__section" aria-label={t.jauges.titre}>
          <h2>{t.jauges.titre}</h2>
          <Gauge
            label={t.jauges.renfo}
            detail={t.jauges.renfoDetail(gauges.strengthSessions, STRENGTH_TARGET_SESSIONS)}
            value={gauges.strengthSessions}
            target={STRENGTH_TARGET_SESSIONS}
          />
          <Gauge
            label={t.jauges.cardio}
            detail={t.jauges.cardioDetail(gauges.cardioMinutes, CARDIO_TARGET_MINUTES)}
            value={gauges.cardioMinutes}
            target={CARDIO_TARGET_MINUTES}
          />
        </section>
      )}

      {aideStep !== undefined && t.aide.etapes[aideStep] && (
        <div className="aide" role="dialog" aria-label={t.aide.etapes[aideStep].titre}>
          <p className="aide__titre">{t.aide.etapes[aideStep].titre}</p>
          <p className="aide__corps">{t.aide.etapes[aideStep].corps}</p>
          <div className="seance-carte__actions">
            <button
              className="bouton"
              type="button"
              onClick={() =>
                setAideStep(aideStep + 1 < t.aide.etapes.length ? aideStep + 1 : undefined)
              }
            >
              {aideStep + 1 < t.aide.etapes.length ? t.aide.suivant : t.aide.fin}
            </button>
            <button className="lien" type="button" onClick={() => setAideStep(undefined)}>
              {t.aide.passer}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

function Gauge({
  label,
  detail,
  value,
  target,
}: {
  label: string;
  detail: string;
  value: number;
  target: number;
}) {
  const percent = Math.min(100, Math.round((value / target) * 100));
  return (
    <div className="jauge">
      <div className="jauge__entete">
        <span className="champ__label">{label}</span>
        <span className="champ__aide">{detail}</span>
      </div>
      <div
        className="jauge__piste"
        role="progressbar"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={target}
      >
        <div className="jauge__barre" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
