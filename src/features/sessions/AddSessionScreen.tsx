// « + Ajouter une séance » (docs/SPEC-AJUSTEMENTS-1.md §3) : type, options,
// aperçu, puis « Démarrer maintenant » (bientôt disponible) ou « Ajouter au
// planning ». L'alerte de charge (+30 %) prévient sans bloquer.

import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BodyMap } from "../../components/BodyMap";
import { addDaysIso, dateForDay, mondayOf, weekdayNumber } from "../../domain/dates";
import {
  FOCUS_ZONES,
  isLoadJumpTooHigh,
  pickFocusZones,
  type Focus,
  type Zone,
} from "../../domain/extra-session";
import { fr } from "../../i18n/fr";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";
import { fetchWeekSessions, sessionTitle, type SessionRow } from "../home/week-data";

const t = fr.seanceAjout;

type Step = "type" | "strength" | "run";
type RunType = keyof typeof t.courseTypes;
type Intensity = keyof typeof t.intensites;

const STRENGTH_DURATIONS = [10, 20, 30, 45] as const;
const FOCUS_KEYS = Object.keys(t.ciblages) as Focus[];
const RUN_TYPES = Object.keys(t.courseTypes) as RunType[];
const INTENSITIES = Object.keys(t.intensites) as Intensity[];

// Minutes « de charge » d'une semaine : séances faites + encore prévues.
function weekMinutes(rows: SessionRow[]): number {
  return rows
    .filter((r) => r.skipped_at === null)
    .reduce((sum, r) => sum + (r.duration_s ?? 0) / 60, 0);
}

function completedMinutes(rows: SessionRow[]): number {
  return rows
    .filter((r) => r.completed_at !== null)
    .reduce((sum, r) => sum + (r.duration_s ?? 0) / 60, 0);
}

function zonesOfRow(row: SessionRow): Zone[] {
  if (row.focus !== null && row.focus in FOCUS_ZONES) {
    return FOCUS_ZONES[row.focus as Exclude<Focus, "auto">];
  }
  return [];
}

// Zones sollicitées dans les dernières 48 h, d'après le ciblage des séances faites.
function workedZonesLast48h(rows: SessionRow[]): Zone[] {
  const limit = Date.now() - 48 * 60 * 60 * 1000;
  const zones = new Set<Zone>();
  for (const row of rows) {
    if (row.completed_at === null || Date.parse(row.completed_at) < limit) continue;
    for (const zone of zonesOfRow(row)) zones.add(zone);
  }
  return [...zones];
}

// Combien de fois chaque zone est travaillée cette semaine (séances faites
// et encore prévues) : « selon mon programme » vise les moins servies.
function setsByZoneFromRows(rows: SessionRow[]): Partial<Record<Zone, number>> {
  const counts: Partial<Record<Zone, number>> = {};
  for (const row of rows) {
    if (row.skipped_at !== null) continue;
    for (const zone of zonesOfRow(row)) counts[zone] = (counts[zone] ?? 0) + 1;
  }
  return counts;
}

export function AddSessionScreen() {
  const navigate = useNavigate();
  const { session, profile } = useAuth();
  const sex = profile?.sex === "female" ? "female" : "male";

  const [step, setStep] = useState<Step>("type");
  const [duration, setDuration] = useState<number>(20);
  const [focus, setFocus] = useState<Focus>("auto");
  const [intensity, setIntensity] = useState<Intensity>("normale");
  const [runType, setRunType] = useState<RunType>("easy");
  const [goalMode, setGoalMode] = useState<"duree" | "distance">("duree");
  const [runDuration, setRunDuration] = useState("30");
  const [runDistance, setRunDistance] = useState("5");
  const [weekRows, setWeekRows] = useState<SessionRow[]>([]);
  const [message, setMessage] = useState<string>();
  const [picking, setPicking] = useState(false);
  const [added, setAdded] = useState(false);
  const [warning, setWarning] = useState(false);

  const today = new Date();
  const monday = mondayOf(today);
  const todayNum = weekdayNumber(today);

  useEffect(() => {
    let cancelled = false;
    void fetchWeekSessions(monday).then((rows) => {
      if (!cancelled && rows) setWeekRows(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [monday]);

  const zones: Zone[] =
    focus === "auto"
      ? pickFocusZones({
          setsByZone: setsByZoneFromRows(weekRows),
          workedLast48h: workedZonesLast48h(weekRows),
        })
      : FOCUS_ZONES[focus];

  const newMinutes =
    step === "run" && goalMode === "duree"
      ? Number(runDuration) || 0
      : step === "run"
        ? 0
        : duration;

  async function addToPlanning(day: number) {
    if (!session) return;
    setPicking(false);

    // Alerte de charge : minutes de cette semaine (+ la nouvelle séance)
    // comparées aux minutes faites la semaine dernière. Information, pas blocage.
    const previous = await fetchWeekSessions(addDaysIso(monday, -7));
    setWarning(
      previous !== null &&
        isLoadJumpTooHigh(completedMinutes(previous), weekMinutes(weekRows) + newMinutes),
    );

    const kind = step === "run" ? "run" : "strength";
    const { error } = await supabase.from("sessions").insert({
      user_id: session.user.id,
      kind,
      title: sessionTitle(kind),
      planned_on: dateForDay(monday, day),
      duration_s: newMinutes > 0 ? Math.round(newMinutes * 60) : null,
      origin: "extra",
      focus: step === "run" ? runType : focus,
      notes:
        step === "run" && goalMode === "distance"
          ? `${t.objectif} : ${runDistance} ${t.distanceKm}`
          : null,
    });
    if (error) {
      setMessage(fr.commun.erreurInattendue);
      return;
    }
    setAdded(true);
  }

  const dayChips = Array.from({ length: 7 }, (_, i) => i + 1).filter((day) => day >= todayNum);

  if (added) {
    return (
      <main className="ecran">
        <h1>{t.titre}</h1>
        <p role="status">{t.ajoutee}</p>
        {warning && (
          <p className="formulaire__erreur" role="alert">
            {t.alerteCharge}
          </p>
        )}
        <Link className="bouton" to="/accueil">
          {fr.onglets.accueil}
        </Link>
      </main>
    );
  }

  return (
    <main className="ecran">
      <h1>{t.titre}</h1>

      {step === "type" && (
        <>
          <p className="app__accroche">{t.typeTitre}</p>
          <button className="bouton" type="button" onClick={() => setStep("strength")}>
            {fr.planning.types.strength}
          </button>
          <button className="bouton" type="button" onClick={() => setStep("run")}>
            {fr.planning.types.run}
          </button>
          <button
            className="bouton bouton--secondaire"
            type="button"
            onClick={() => void navigate("/declarer-activite")}
          >
            {fr.commun.declarerActivite}
          </button>
        </>
      )}

      {step === "strength" && (
        <section className="formulaire">
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.duree}</legend>
            <div className="chips" role="radiogroup" aria-label={t.duree}>
              {STRENGTH_DURATIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={duration === d}
                  className={`chip${duration === d ? " chip--actif" : ""}`}
                  onClick={() => setDuration(d)}
                >
                  {d} min
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.ciblage}</legend>
            <div className="chips" role="radiogroup" aria-label={t.ciblage}>
              {FOCUS_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={focus === key}
                  className={`chip${focus === key ? " chip--actif" : ""}`}
                  onClick={() => setFocus(key)}
                >
                  {t.ciblages[key]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.intensite}</legend>
            <div className="chips" role="radiogroup" aria-label={t.intensite}>
              {INTENSITIES.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={intensity === key}
                  className={`chip${intensity === key ? " chip--actif" : ""}`}
                  onClick={() => setIntensity(key)}
                >
                  {t.intensites[key]}
                </button>
              ))}
            </div>
          </fieldset>

          <section className="reglages__section" aria-label={t.apercu}>
            <h2>{t.apercu}</h2>
            <p className="champ__aide">
              {t.ciblages[focus]} · {duration} min · {t.intensites[intensity]}
            </p>
            <p className="champ__label">{t.zonesTravaillees}</p>
            <BodyMap sex={sex} selected={zones} maxReached={false} readOnly />
            <p className="champ__aide">{t.apercuExercices}</p>
          </section>
        </section>
      )}

      {step === "run" && (
        <section className="formulaire">
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{fr.planning.types.run}</legend>
            <div className="chips" role="radiogroup" aria-label={fr.planning.types.run}>
              {RUN_TYPES.map((key) => (
                <button
                  key={key}
                  type="button"
                  role="radio"
                  aria-checked={runType === key}
                  className={`chip${runType === key ? " chip--actif" : ""}`}
                  onClick={() => setRunType(key)}
                >
                  {t.courseTypes[key]}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.objectif}</legend>
            <div className="chips" role="radiogroup" aria-label={t.objectif}>
              <button
                type="button"
                role="radio"
                aria-checked={goalMode === "duree"}
                className={`chip${goalMode === "duree" ? " chip--actif" : ""}`}
                onClick={() => setGoalMode("duree")}
              >
                {t.objectifDuree}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={goalMode === "distance"}
                className={`chip${goalMode === "distance" ? " chip--actif" : ""}`}
                onClick={() => setGoalMode("distance")}
              >
                {t.objectifDistance}
              </button>
            </div>
          </fieldset>
          {goalMode === "duree" ? (
            <NumberField label={t.dureeMin} value={runDuration} onChange={setRunDuration} />
          ) : (
            <NumberField label={t.distanceKm} value={runDistance} onChange={setRunDistance} />
          )}
        </section>
      )}

      {step !== "type" && (
        <>
          {message && <p role="status">{message}</p>}
          <button
            className="bouton"
            type="button"
            onClick={() => setMessage(fr.commun.bientotDisponible)}
          >
            {t.demarrer}
          </button>
          <button
            className="bouton bouton--secondaire"
            type="button"
            onClick={() => setPicking(!picking)}
          >
            {t.ajouterPlanning}
          </button>
          {picking && (
            <div className="champ">
              <p className="champ__label">{t.choisirJour}</p>
              <div className="chips">
                {dayChips.map((day) => (
                  <button
                    key={day}
                    type="button"
                    className="chip"
                    onClick={() => void addToPlanning(day)}
                  >
                    {fr.onboarding.etape4.joursListe[day - 1]}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="lien" type="button" onClick={() => setStep("type")}>
            {fr.commun.retour}
          </button>
        </>
      )}
    </main>
  );
}

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="champ">
      <label className="champ__label">
        {label}
        <input
          className="champ__input"
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      </label>
    </div>
  );
}
