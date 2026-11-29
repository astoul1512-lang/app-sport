// Écran Séance guidée (lot 2) : aperçu de la séance générée, puis chrono à
// anneau, annonces vocales, bips 3-2-1, saisie reps/RIR pendant les repos,
// et enregistrement (sessions + set_logs) à la fin.
//
// Pièges iOS couverts (CLAUDE.md) : AudioContext et speechSynthesis débloqués
// dans le geste « Démarrer » ; temps calculé depuis performance.now(), jamais
// décrémenté ; Wake Lock pendant toute la séance.

import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { BodyMap } from "../../components/BodyMap";
import { ExerciseFigure } from "../../components/ExerciseFigure";
import { exerciseById } from "../../domain/catalog";
import { isoDate } from "../../domain/dates";
import type { Focus, Zone } from "../../domain/extra-session";
import type { Level } from "../../domain/level";
import {
  generateSession,
  type GeneratedSession,
  type Intensity,
  type SessionStep,
} from "../../domain/session-generator";
import { extendStep, locate, totalSeconds } from "../../domain/timer";
import { fr } from "../../i18n/fr";
import { countBeep, unlockAudio } from "../../lib/audio";
import { readSeanceSettings } from "../../lib/seance-settings";
import { keepScreenOn } from "../../lib/wake-lock";
import { speak, stopSpeaking, unlockVoice } from "../../lib/voice";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";
import { sessionTitle } from "../home/week-data";

const t = fr.seance;

// Paramètres passés par « Démarrer » (accueil ou ajout de séance).
export type SessionLaunch = {
  minutes: number;
  focus: Focus;
  intensity: Intensity;
  sessionId?: string; // séance planifiée existante à compléter
  forbiddenZones48h?: string[];
};

type SetLog = { exerciseId: string; setIndex: number; reps: number; rir: number };

function exerciseName(id: string | undefined): string | undefined {
  return id ? exerciseById(id)?.name : undefined;
}

export function SessionScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const { session, profile } = useAuth();
  const launch = (location.state ?? null) as SessionLaunch | null;

  const settings = readSeanceSettings(profile?.settings);
  const [generated] = useState<GeneratedSession | undefined>(() => {
    if (!launch) return undefined;
    return generateSession({
      targetMinutes: launch.minutes,
      focus: launch.focus,
      intensity: launch.intensity,
      level: (profile?.level ?? "beginner") as Level,
      apartmentMode: false,
      forbiddenZones48h: (launch.forbiddenZones48h ?? []) as Zone[],
      seed: new Date().getDate() * 1000 + new Date().getHours() * 60 + new Date().getMinutes(),
    });
  });

  const [phase, setPhase] = useState<"apercu" | "encours" | "fin">("apercu");
  const [steps, setSteps] = useState<SessionStep[]>([]);
  const [running, setRunning] = useState(false);
  const [position, setPosition] = useState({ index: 0, remaining: 0, done: false });
  const [logs, setLogs] = useState<SetLog[]>([]);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [actualMinutes, setActualMinutes] = useState(0);

  const startRef = useRef(0); // performance.now() au (re)démarrage
  const baseRef = useRef(0); // secondes accumulées avant la pause en cours
  // Les refs sont la source de vérité de la boucle du chrono ; les états
  // `steps` et `logs` ne servent qu'au rendu.
  const stepsRef = useRef<SessionStep[]>([]);
  const logsRef = useRef<SetLog[]>([]);
  const lastIndexRef = useRef(-1);
  const lastBeepRef = useRef(-1);
  const releaseWakeLock = useRef<() => void>(() => undefined);
  const unmountedRef = useRef(false);
  // Temps réellement passé : horloge murale moins les pauses.
  const wallStartRef = useRef(0);
  const pausedAtRef = useRef<number | undefined>(undefined);
  const pausedTotalRef = useRef(0);
  const actualSecondsRef = useRef(0);
  // Une fois la séance écrite en base, « Réessayer » ne la recrée pas.
  const savedSessionIdRef = useRef<string | undefined>(undefined);

  // Redirection si l'écran est ouvert sans séance (rechargement, lien direct).
  useEffect(() => {
    if (!launch || !generated) void navigate("/accueil", { replace: true });
  }, [launch, generated, navigate]);

  function elapsed(): number {
    return baseRef.current + (running ? (performance.now() - startRef.current) / 1000 : 0);
  }

  function announce(step: SessionStep, index: number) {
    if (!settings.voice) return;
    const name = exerciseName(step.exerciseId);
    if (step.kind === "work" && name) {
      speak(t.annonceTravail(name, step.reps), settings.voice);
    } else if (step.kind === "rest") {
      const next = stepsRef.current.slice(index + 1).find((s) => s.kind === "work" && s.exerciseId);
      speak(
        t.annonceRepos(Math.round(step.seconds), exerciseName(next?.exerciseId)),
        settings.voice,
      );
    }
  }

  async function save() {
    if (!session || !generated) return;
    setSaveState("saving");
    // Durée réellement passée (pauses déduites), pas la durée prévue :
    // « Passer » et « +15 s » la font varier.
    const actualSeconds =
      actualSecondsRef.current > 0
        ? actualSecondsRef.current
        : Math.round(totalSeconds(stepsRef.current));
    const today = isoDate(new Date());

    // « Réessayer » ne doit jamais créer une deuxième séance : une fois la
    // ligne sessions écrite, on ne rejoue que ce qui a échoué (set_logs).
    if (savedSessionIdRef.current === undefined) {
      if (launch?.sessionId) {
        const { error } = await supabase
          .from("sessions")
          .update({ completed_at: new Date().toISOString(), duration_s: actualSeconds })
          .eq("id", launch.sessionId);
        if (error) {
          setSaveState("error");
          return;
        }
        savedSessionIdRef.current = launch.sessionId;
      } else {
        const { data, error } = await supabase
          .from("sessions")
          .insert({
            user_id: session.user.id,
            kind: "strength",
            title: sessionTitle("strength"),
            planned_on: today,
            duration_s: actualSeconds,
            origin: "extra",
            focus: launch?.focus ?? null,
            completed_at: new Date().toISOString(),
          })
          .select("id")
          .single();
        if (error || !data) {
          setSaveState("error");
          return;
        }
        savedSessionIdRef.current = data.id;
      }
    }
    const sessionId = savedSessionIdRef.current;

    // Une ligne par série : répétitions saisies (ou cibles) pour les exercices
    // en reps, durée tenue pour ceux en secondes. RIR par défaut selon
    // l'intensité choisie (douce 3, normale 2, intense 1).
    const workSets = stepsRef.current
      .map((step, index) => ({ step, index }))
      .filter(({ step }) => step.kind === "work" && step.exerciseId && step.phase !== "technique");
    const rows = workSets.map(({ step, index }, setNumber) => {
      const log = logsRef.current.find((l) => l.setIndex === index);
      return {
        user_id: session.user.id,
        session_id: sessionId,
        exercise_id: step.exerciseId as string,
        set_index: setNumber,
        reps: log?.reps ?? step.reps ?? null,
        seconds: step.reps === undefined ? Math.round(step.seconds) : null,
        rir: log?.rir ?? generated.rirDefault,
      };
    });
    if (rows.length > 0) {
      const { error } = await supabase.from("set_logs").insert(rows);
      if (error) {
        setSaveState("error");
        return;
      }
    }
    setSaveState("saved");
  }

  function start() {
    if (!generated) return;
    // Débloquer son et voix DANS le geste utilisateur (iOS).
    unlockAudio();
    unlockVoice();
    // Si l'écran est quitté avant que le verrou n'arrive, on le relâche aussitôt.
    void keepScreenOn().then((release) => {
      if (unmountedRef.current) release();
      else releaseWakeLock.current = release;
    });
    wallStartRef.current = performance.now();
    pausedTotalRef.current = 0;
    pausedAtRef.current = undefined;
    const prep: SessionStep = {
      kind: "prep",
      seconds: settings.prepSeconds,
      phase: "warmup",
    };
    const all = [prep, ...generated.steps];
    setSteps(all);
    stepsRef.current = all;
    baseRef.current = 0;
    startRef.current = performance.now();
    setRunning(true);
    setPhase("encours");
    speak(t.annonceEchauffement, settings.voice);
  }

  // Boucle du chrono : la position découle du temps écoulé, pas d'un compteur.
  useEffect(() => {
    if (phase !== "encours" || !running) return;
    const interval = setInterval(() => {
      const pos = locate(stepsRef.current, elapsed());
      setPosition(pos);

      const step = stepsRef.current[pos.index];
      if (!step) return;

      // Annonce au changement d'étape.
      if (pos.index !== lastIndexRef.current) {
        lastIndexRef.current = pos.index;
        lastBeepRef.current = -1;
        announce(step, pos.index);
      }

      // Bips 3-2-1 en fin d'étape (travail et repos uniquement).
      const whole = Math.ceil(pos.remaining);
      if (whole <= 3 && whole >= 1 && whole !== lastBeepRef.current && step.kind !== "prep") {
        lastBeepRef.current = whole;
        countBeep(settings.volume, whole === 1);
      }

      if (pos.done) {
        actualSecondsRef.current = Math.round(
          (performance.now() - wallStartRef.current - pausedTotalRef.current) / 1000,
        );
        setActualMinutes(Math.max(1, Math.round(actualSecondsRef.current / 60)));
        setRunning(false);
        setPhase("fin");
        speak(t.annonceFin, settings.voice);
        releaseWakeLock.current();
        void save();
      }
    }, 200);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- boucle liée à l'état courant uniquement
  }, [phase, running]);

  // Coupe voix et verrou si on quitte l'écran en pleine séance.
  useEffect(
    () => () => {
      unmountedRef.current = true;
      stopSpeaking();
      releaseWakeLock.current();
    },
    [],
  );

  function pauseOrResume() {
    if (running) {
      baseRef.current = elapsed();
      pausedAtRef.current = performance.now();
      setRunning(false);
      stopSpeaking();
    } else {
      if (pausedAtRef.current !== undefined) {
        pausedTotalRef.current += performance.now() - pausedAtRef.current;
        pausedAtRef.current = undefined;
      }
      startRef.current = performance.now();
      setRunning(true);
    }
  }

  function addFifteen() {
    setSteps((current) => {
      const next = extendStep(current, position.index, 15);
      stepsRef.current = next;
      return next;
    });
  }

  function updateLogs(next: SetLog[]) {
    logsRef.current = next;
    setLogs(next);
  }

  function skipStep() {
    const starts = stepsRef.current
      .slice(0, position.index + 1)
      .reduce((s, st) => s + st.seconds, 0);
    baseRef.current = starts;
    startRef.current = performance.now();
    if (!running) setRunning(true);
  }

  function stopNow() {
    stopSpeaking();
    releaseWakeLock.current();
    void navigate("/accueil");
  }

  // Saisie reps/RIR : pendant le repos qui suit une série en répétitions.
  const currentStep = steps[position.index];
  const previousWork =
    currentStep?.kind === "rest"
      ? [...steps.slice(0, position.index)].reverse().find((s) => s.kind === "work" && s.reps)
      : undefined;
  const previousWorkIndex = previousWork ? steps.lastIndexOf(previousWork, position.index) : -1;

  function logFor(index: number): SetLog | undefined {
    return logs.find((l) => l.setIndex === index);
  }

  function updateLog(index: number, patch: Partial<SetLog>) {
    const step = steps[index];
    if (!step?.exerciseId) return;
    const existing = logsRef.current.find((l) => l.setIndex === index);
    updateLogs(
      existing
        ? logsRef.current.map((l) => (l.setIndex === index ? { ...l, ...patch } : l))
        : [
            ...logsRef.current,
            {
              exerciseId: step.exerciseId,
              setIndex: index,
              reps: step.reps ?? 0,
              rir: generated?.rirDefault ?? 2,
              ...patch,
            },
          ],
    );
  }

  if (!generated) return null;

  const sex = profile?.sex === "female" ? "female" : "male";
  const exerciseIds = [
    ...new Set(
      generated.steps
        .filter((s) => s.kind === "work" && s.exerciseId && s.phase !== "technique")
        .map((s) => s.exerciseId as string),
    ),
  ];

  if (phase === "apercu") {
    return (
      <main className="ecran">
        <h1>{t.formats[generated.format]}</h1>
        <p className="seance-carte__type">
          {t.duree(Math.round(generated.totalSeconds / 60))} · {t.eclairs(generated.intensityBolts)}
        </p>
        {generated.warning48h && (
          <p className="formulaire__erreur" role="alert">
            {t.avertissement48h}
          </p>
        )}
        <section className="reglages__section">
          <h2>{t.exercices}</h2>
          <ul className="seance-liste">
            {exerciseIds.map((id) => (
              <li key={id}>{exerciseName(id)}</li>
            ))}
          </ul>
        </section>
        <BodyMap sex={sex} selected={generated.zones} maxReached={false} readOnly />
        <button className="bouton" type="button" onClick={start}>
          {fr.accueil.demarrer}
        </button>
        <Link className="lien" to="/accueil">
          {fr.commun.retour}
        </Link>
      </main>
    );
  }

  if (phase === "fin") {
    return (
      <main className="ecran ecran--centre">
        <h1>{t.terminee}</h1>
        <p className="app__accroche">
          {t.bravo(actualMinutes || Math.max(1, Math.round(totalSeconds(steps) / 60)))}
        </p>
        {saveState === "error" && (
          <>
            <p className="formulaire__erreur" role="alert">
              {t.erreurEnregistrement}
            </p>
            <button className="bouton bouton--secondaire" type="button" onClick={() => void save()}>
              {t.reessayer}
            </button>
          </>
        )}
        {saveState === "saved" && <p role="status">{fr.declarer.enregistree}</p>}
        <Link className="bouton" to="/accueil">
          {t.retourAccueil}
        </Link>
      </main>
    );
  }

  // Séance en cours.
  const step = currentStep;
  const stepName = exerciseName(step?.exerciseId);
  const nextWork = steps.slice(position.index + 1).find((s) => s.kind === "work" && s.exerciseId);
  const ringTotal = step?.seconds ?? 1;
  const ringFraction = Math.max(0, Math.min(1, position.remaining / ringTotal));
  const exercise = step?.exerciseId ? exerciseById(step.exerciseId) : undefined;

  return (
    <main className="ecran seance">
      <p className="progression__etiquette">
        {step ? t.phases[step.phase] : ""}
        {step?.kind === "rest" ? ` · ${t.repos}` : ""}
      </p>

      <div className="anneau" role="timer" aria-label={`${Math.ceil(position.remaining)} s`}>
        <svg viewBox="0 0 120 120">
          <circle className="anneau__fond" cx="60" cy="60" r="52" />
          <circle
            className={`anneau__barre${step?.kind === "rest" ? " anneau__barre--repos" : ""}`}
            cx="60"
            cy="60"
            r="52"
            strokeDasharray={`${Math.PI * 104}`}
            strokeDashoffset={`${Math.PI * 104 * (1 - ringFraction)}`}
          />
        </svg>
        <span className="anneau__temps">{Math.ceil(position.remaining)}</span>
      </div>

      {step?.kind === "work" && step.exerciseId && (
        <section className="seance__exercice">
          <h1>{stepName}</h1>
          {step.reps !== undefined && (
            <p className="app__accroche">
              {t.repsCible(step.reps)} · {t.rirConsigne(generated.rirTarget)}
            </p>
          )}
          <ExerciseFigure exerciseId={step.exerciseId} label={stepName} />
          {exercise && <p className="champ__aide">{exercise.cues.join(" · ")}</p>}
        </section>
      )}

      {step?.kind === "prep" && (
        <section className="seance__exercice">
          <h1>{t.phases.warmup}</h1>
          <p className="champ__aide">{t.echauffementConsigne}</p>
        </section>
      )}

      {step?.kind === "transition" && step.phase === "cooldown" && (
        <section className="seance__exercice">
          <h1>{t.phases.cooldown}</h1>
          <p className="champ__aide">{t.retourAuCalmeConsigne}</p>
        </section>
      )}

      {/* Transition entre deux exercices : on prépare le suivant. */}
      {step?.kind === "transition" && step.phase !== "cooldown" && nextWork?.exerciseId && (
        <section className="seance__exercice">
          <h1>{t.ensuite(exerciseName(nextWork.exerciseId) ?? "")}</h1>
          <ExerciseFigure
            exerciseId={nextWork.exerciseId}
            label={exerciseName(nextWork.exerciseId)}
          />
        </section>
      )}

      {step?.kind === "rest" && (
        <section className="seance__exercice">
          {nextWork?.exerciseId && (
            <>
              <h1>{t.ensuite(exerciseName(nextWork.exerciseId) ?? "")}</h1>
              <ExerciseFigure
                exerciseId={nextWork.exerciseId}
                label={exerciseName(nextWork.exerciseId)}
              />
            </>
          )}
          {previousWork && previousWorkIndex >= 0 && (
            <div className="seance__log">
              <p className="champ__label">{t.serieFaite}</p>
              <div className="seance__log-ligne">
                <span className="champ__aide">{t.repsFaites}</span>
                <div className="chips">
                  {[-2, -1, 0, 1].map((delta) => {
                    const target = previousWork.reps ?? 0;
                    const value = Math.max(1, target + delta);
                    const current = logFor(previousWorkIndex)?.reps ?? target;
                    return (
                      <button
                        key={delta}
                        type="button"
                        className={`chip${current === value ? " chip--actif" : ""}`}
                        onClick={() => updateLog(previousWorkIndex, { reps: value })}
                      >
                        {value}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="seance__log-ligne">
                <span className="champ__aide">{t.rirFaite}</span>
                <div className="chips">
                  {[0, 1, 2, 3, 4].map((rir) => (
                    <button
                      key={rir}
                      type="button"
                      className={`chip${(logFor(previousWorkIndex)?.rir ?? generated.rirDefault) === rir ? " chip--actif" : ""}`}
                      onClick={() => updateLog(previousWorkIndex, { rir })}
                    >
                      {rir}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      <div className="seance-carte__actions">
        <button className="bouton bouton--secondaire" type="button" onClick={pauseOrResume}>
          {running ? t.pause : t.reprendre}
        </button>
        <button className="bouton bouton--secondaire" type="button" onClick={addFifteen}>
          {t.plus15}
        </button>
        <button className="bouton bouton--secondaire" type="button" onClick={skipStep}>
          {t.passerEtape}
        </button>
        <button className="bouton bouton--danger" type="button" onClick={stopNow}>
          {t.arreter}
        </button>
      </div>
    </main>
  );
}
