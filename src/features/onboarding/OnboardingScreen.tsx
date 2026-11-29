import { useId, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { BodyMap } from "../../components/BodyMap";
import { BodySilhouette } from "../../components/BodySilhouette";
import { GoalCards, type GoalKey } from "../../components/GoalCards";
import { PlanningEditor } from "../../components/PlanningEditor";
import { SilhouetteSliders } from "../../components/SilhouetteSliders";
import { validateProfileBasics, type ProfileBasicsError } from "../../domain/auth-validation";
import type { Zone } from "../../domain/extra-session";
import { deriveLevel, type LevelTests } from "../../domain/level";
import type { DaySlot } from "../../domain/planning";
import { describeGoalGap, type SilhouetteLevels } from "../../domain/silhouette";
import { fr } from "../../i18n/fr";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";

const TOTAL_STEPS = 4;
const t = fr.onboarding;

type Sex = "male" | "female";
type HealthKey = keyof typeof t.etape4.santeQuestions;

// Sous-étapes de l'étape 2 « Objectif » (docs/SPEC-AJUSTEMENTS-1.md §2) :
// cartes d'objectif → curseurs d'aujourd'hui → curseurs de l'objectif →
// résumé côte à côte → zones sur la carte du corps.
type GoalSubStep = "goals" | "now" | "target" | "summary" | "zones";
const GOAL_SUB_STEPS: GoalSubStep[] = ["goals", "now", "target", "summary", "zones"];

const EQUIPMENT_KEYS = Object.keys(
  t.etape4.materielListe,
) as (keyof typeof t.etape4.materielListe)[];
const HEALTH_KEYS = Object.keys(t.etape4.santeQuestions) as HealthKey[];

function parseNumber(raw: string): number {
  return Number(raw.trim().replace(",", "."));
}

export function OnboardingScreen() {
  const navigate = useNavigate();
  const { session, refreshProfile } = useAuth();

  const [step, setStep] = useState(1);
  const [basics, setBasics] = useState({
    displayName: "",
    sex: "male" as Sex,
    birthYear: "",
    heightCm: "",
    weightKg: "",
    waistCm: "",
  });
  const [basicsErrors, setBasicsErrors] = useState<ProfileBasicsError[]>([]);
  const [goalSub, setGoalSub] = useState<GoalSubStep>("goals");
  const [goalMain, setGoalMain] = useState<GoalKey>();
  const [goalSecondary, setGoalSecondary] = useState<GoalKey>();
  const [levelsNow, setLevelsNow] = useState<SilhouetteLevels>({ fat: 2, muscle: 2 });
  const [levelsGoal, setLevelsGoal] = useState<SilhouetteLevels>({ fat: 2, muscle: 2 });
  const [zones, setZones] = useState<Zone[]>([]);
  const [tests, setTests] = useState({ pushups: "", squats: "", plank: "", run: "" });
  const [unknownLevel, setUnknownLevel] = useState(false);
  const [slots, setSlots] = useState<DaySlot[]>([]);
  const [equipment, setEquipment] = useState<string[]>([]);
  const [pains, setPains] = useState("");
  const [health, setHealth] = useState<Record<HealthKey, boolean | null>>({
    cardiaque: null,
    douleurPoitrine: null,
    vertiges: null,
    traitement: null,
  });
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string>();

  const parsedTests: LevelTests = unknownLevel
    ? {}
    : {
        ...(tests.pushups !== "" && { pushupsMax: parseNumber(tests.pushups) }),
        ...(tests.squats !== "" && { squats1Min: parseNumber(tests.squats) }),
        ...(tests.plank !== "" && { plankS: parseNumber(tests.plank) }),
        ...(tests.run !== "" && { runMin: parseNumber(tests.run) }),
      };
  const level = deriveLevel(parsedTests);
  const healthAlert = HEALTH_KEYS.some((key) => health[key] === true);
  // « Ton programme : 3 séances maison et 2 sorties course par semaine. »
  const programmePhrase = fr.silhouette.programme(
    slots.filter((s) => s.type === "strength").length,
    slots.filter((s) => s.type === "run").length,
    slots.filter((s) => s.type === "any").length,
  );

  function nextFromBasics() {
    const result = validateProfileBasics({
      displayName: basics.displayName,
      sex: basics.sex,
      birthYear: parseNumber(basics.birthYear),
      heightCm: parseNumber(basics.heightCm),
      weightKg: parseNumber(basics.weightKg),
      waistCm: parseNumber(basics.waistCm),
    });
    setBasicsErrors(result.errors);
    if (result.valid) setStep(2);
  }

  function nextGoalSub() {
    const index = GOAL_SUB_STEPS.indexOf(goalSub);
    const next = GOAL_SUB_STEPS[index + 1];
    if (next) setGoalSub(next);
    else setStep(3);
  }

  function toggleZone(zone: Zone) {
    setZones(zones.includes(zone) ? zones.filter((z) => z !== zone) : [...zones, zone]);
  }

  async function finish() {
    if (!session) return;
    setSaving(true);
    setSaveError(undefined);

    const userId = session.user.id;
    const answeredHealth = Object.fromEntries(
      HEALTH_KEYS.filter((key) => health[key] !== null).map((key) => [key, health[key]]),
    );
    // Les mesures d'abord : si l'enregistrement du profil échouait après,
    // l'onboarding resterait accessible et rien ne serait perdu. L'inverse
    // marquerait l'onboarding terminé en ayant perdu poids et tour de taille.
    const { error: measurementError } = await supabase.from("measurements").insert({
      user_id: userId,
      weight_kg: parseNumber(basics.weightKg),
      waist_cm: parseNumber(basics.waistCm),
    });
    const { error: profileError } = measurementError
      ? { error: measurementError }
      : await supabase.from("profiles").upsert({
          user_id: userId,
          display_name: basics.displayName.trim(),
          sex: basics.sex,
          birth_year: parseNumber(basics.birthYear),
          height_cm: parseNumber(basics.heightCm),
          goal_main: goalMain ?? null,
          goal_secondary: goalSecondary ?? null,
          fat_level_now: levelsNow.fat,
          muscle_level_now: levelsNow.muscle,
          fat_level_goal: levelsGoal.fat,
          muscle_level_goal: levelsGoal.muscle,
          priority_zones: zones,
          availability: slots,
          equipment,
          limitations: pains.trim() === "" ? null : pains.trim(),
          health_screening: answeredHealth,
          level,
          onboarding_completed_at: new Date().toISOString(),
        });

    if (profileError || measurementError) {
      setSaving(false);
      setSaveError(fr.commun.erreurInattendue);
      return;
    }
    // Par sessionStorage et non par l'état de navigation : le garde de route
    // peut rediriger vers l'accueil avant notre navigate et perdrait l'état.
    sessionStorage.setItem("app-sport.bienvenue", "1");
    await refreshProfile();
    void navigate("/accueil", { replace: true });
  }

  return (
    <main className="ecran">
      <p className="progression__etiquette">{t.etape(step, TOTAL_STEPS)}</p>
      <div
        className="progression"
        role="progressbar"
        aria-valuenow={step}
        aria-valuemin={1}
        aria-valuemax={TOTAL_STEPS}
        aria-label={t.titre}
      >
        {/* L'étape 2 a 5 sous-écrans : la barre avance aussi entre eux. */}
        <div
          className="progression__barre"
          style={{
            width: `${
              ((step === 2
                ? 1 + (GOAL_SUB_STEPS.indexOf(goalSub) + 1) / GOAL_SUB_STEPS.length
                : step) /
                TOTAL_STEPS) *
              100
            }%`,
          }}
        />
      </div>

      {step === 1 && (
        <section className="formulaire">
          <h1>{t.etape1.titre}</h1>
          <TextField
            label={t.etape1.prenom}
            value={basics.displayName}
            onChange={(v) => setBasics({ ...basics, displayName: v })}
            autoComplete="given-name"
            error={errorText(basicsErrors, "display-name-required")}
          />
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.etape1.sexe}</legend>
            <div className="chips" role="radiogroup" aria-label={t.etape1.sexe}>
              <Chip
                checked={basics.sex === "male"}
                onToggle={() => setBasics({ ...basics, sex: "male" })}
                label={t.etape1.homme}
                radio
              />
              <Chip
                checked={basics.sex === "female"}
                onToggle={() => setBasics({ ...basics, sex: "female" })}
                label={t.etape1.femme}
                radio
              />
            </div>
          </fieldset>
          <TextField
            label={t.etape1.anneeNaissance}
            value={basics.birthYear}
            onChange={(v) => setBasics({ ...basics, birthYear: v })}
            numeric
            error={errorText(basicsErrors, "birth-year-range")}
          />
          <TextField
            label={t.etape1.taille}
            value={basics.heightCm}
            onChange={(v) => setBasics({ ...basics, heightCm: v })}
            numeric
            error={errorText(basicsErrors, "height-range")}
          />
          <TextField
            label={t.etape1.poids}
            value={basics.weightKg}
            onChange={(v) => setBasics({ ...basics, weightKg: v })}
            numeric
            error={errorText(basicsErrors, "weight-range")}
          />
          <TextField
            label={t.etape1.tourDeTaille}
            value={basics.waistCm}
            onChange={(v) => setBasics({ ...basics, waistCm: v })}
            numeric
            hint={t.etape1.aideTourDeTaille}
            error={errorText(basicsErrors, "waist-range")}
          />
          <button className="bouton" type="button" onClick={nextFromBasics}>
            {fr.commun.continuer}
          </button>
        </section>
      )}

      {step === 2 && goalSub === "goals" && (
        <section className="formulaire">
          <h1>{fr.objectifEtape.titre}</h1>
          <p className="app__accroche">{fr.objectifEtape.consigne}</p>
          <GoalCards
            main={goalMain}
            secondary={goalSecondary}
            onChange={(main, secondary) => {
              setGoalMain(main);
              setGoalSecondary(secondary);
            }}
          />
          <StepActions onNext={nextGoalSub} onSkip={nextGoalSub} />
        </section>
      )}

      {step === 2 && goalSub === "now" && (
        <section className="formulaire">
          <h1>{fr.silhouette.reglageAujourdHui}</h1>
          <SilhouetteSliders sex={basics.sex} value={levelsNow} onChange={setLevelsNow} />
          <StepActions onNext={nextGoalSub} onSkip={nextGoalSub} />
        </section>
      )}

      {step === 2 && goalSub === "target" && (
        <section className="formulaire">
          <h1>{fr.silhouette.reglageObjectif}</h1>
          <SilhouetteSliders sex={basics.sex} value={levelsGoal} onChange={setLevelsGoal} />
          <StepActions onNext={nextGoalSub} onSkip={nextGoalSub} />
        </section>
      )}

      {step === 2 && goalSub === "summary" && (
        <section className="formulaire">
          <h1>{fr.silhouette.resumeTitre}</h1>
          <div className="silhouettes-duo">
            <figure>
              <BodySilhouette
                sex={basics.sex}
                fat={levelsNow.fat}
                muscle={levelsNow.muscle}
                width={110}
              />
              <figcaption>{fr.silhouette.aujourdHui}</figcaption>
            </figure>
            <figure>
              <BodySilhouette
                sex={basics.sex}
                fat={levelsGoal.fat}
                muscle={levelsGoal.muscle}
                width={110}
              />
              <figcaption>{fr.silhouette.monObjectif}</figcaption>
            </figure>
          </div>
          <p role="status">{fr.silhouette.resume(describeGoalGap(levelsNow, levelsGoal))}</p>
          <p className="champ__aide">{fr.silhouette.prudence}</p>
          <StepActions onNext={nextGoalSub} onSkip={nextGoalSub} />
        </section>
      )}

      {step === 2 && goalSub === "zones" && (
        <section className="formulaire">
          <h1>{fr.zonesEtape.titre}</h1>
          <p className="app__accroche">{fr.zonesEtape.consigne}</p>
          <BodyMap
            sex={basics.sex}
            selected={zones}
            maxReached={zones.length >= 3}
            onToggle={toggleZone}
          />
          {zones.length >= 3 && <p className="champ__aide">{t.etape2.zonesMax}</p>}
          <StepActions onNext={nextGoalSub} onSkip={nextGoalSub} />
        </section>
      )}

      {step === 3 && (
        <section className="formulaire">
          <h1>{t.etape3.titre}</h1>
          <p className="app__accroche">{t.etape3.consigne}</p>
          <Chip
            checked={unknownLevel}
            onToggle={() => setUnknownLevel(!unknownLevel)}
            label={t.etape3.jeNeSaisPas}
          />
          {!unknownLevel && (
            <>
              <TextField
                label={t.etape3.pompes}
                value={tests.pushups}
                onChange={(v) => setTests({ ...tests, pushups: v })}
                numeric
              />
              <TextField
                label={t.etape3.squats}
                value={tests.squats}
                onChange={(v) => setTests({ ...tests, squats: v })}
                numeric
              />
              <TextField
                label={t.etape3.gainage}
                value={tests.plank}
                onChange={(v) => setTests({ ...tests, plank: v })}
                numeric
              />
              <TextField
                label={t.etape3.course}
                value={tests.run}
                onChange={(v) => setTests({ ...tests, run: v })}
                numeric
              />
            </>
          )}
          <p role="status">{t.etape3.niveauCalcule[level]}</p>
          <StepActions onNext={() => setStep(4)} onSkip={() => setStep(4)} />
        </section>
      )}

      {step === 4 && (
        <section className="formulaire">
          <h1>{t.etape4.titre}</h1>
          <p className="app__accroche">{fr.planning.consigne}</p>
          <PlanningEditor slots={slots} onChange={setSlots} />
          {programmePhrase && <p role="status">{programmePhrase}</p>}
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.etape4.materiel}</legend>
            <div className="chips">
              {EQUIPMENT_KEYS.map((item) => (
                <Chip
                  key={item}
                  checked={equipment.includes(item)}
                  onToggle={() =>
                    setEquipment(
                      equipment.includes(item)
                        ? equipment.filter((e) => e !== item)
                        : [...equipment, item],
                    )
                  }
                  label={t.etape4.materielListe[item]}
                />
              ))}
            </div>
          </fieldset>
          <TextField
            label={t.etape4.douleurs}
            value={pains}
            onChange={setPains}
            hint={t.etape4.douleursExemple}
          />
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.etape4.sante}</legend>
            {HEALTH_KEYS.map((key) => (
              <YesNo
                key={key}
                question={t.etape4.santeQuestions[key]}
                value={health[key]}
                onChange={(value) => setHealth({ ...health, [key]: value })}
              />
            ))}
          </fieldset>
          {healthAlert && (
            <p className="formulaire__erreur" role="alert">
              {t.etape4.santeAlerte}
            </p>
          )}
          {saveError && (
            <p className="formulaire__erreur" role="alert">
              {saveError}
            </p>
          )}
          <button className="bouton" type="button" disabled={saving} onClick={() => void finish()}>
            {t.etape4.terminer}
          </button>
          <button className="lien" type="button" disabled={saving} onClick={() => void finish()}>
            {fr.commun.passerEtape}
          </button>
        </section>
      )}
    </main>
  );
}

function errorText(errors: ProfileBasicsError[], code: ProfileBasicsError): string | undefined {
  return errors.includes(code) ? fr.erreursFormulaire.profil[code] : undefined;
}

function TextField({
  label,
  value,
  onChange,
  numeric,
  hint,
  error,
  autoComplete,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  numeric?: boolean;
  hint?: string | undefined;
  error?: string | undefined;
  autoComplete?: string;
}) {
  const id = useId();
  return (
    <div className="champ">
      <label className="champ__label" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="champ__input"
        type="text"
        inputMode={numeric ? "decimal" : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        autoComplete={autoComplete}
        aria-invalid={error ? true : undefined}
      />
      {hint && !error && <p className="champ__aide">{hint}</p>}
      {error && (
        <p className="champ__erreur" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Chip({
  checked,
  onToggle,
  label,
  disabled,
  radio,
}: {
  checked: boolean;
  onToggle: () => void;
  label: string;
  disabled?: boolean;
  radio?: boolean;
}) {
  return (
    <button
      type="button"
      className={`chip${checked ? " chip--actif" : ""}`}
      aria-pressed={radio ? undefined : checked}
      aria-checked={radio ? checked : undefined}
      role={radio ? "radio" : undefined}
      disabled={disabled}
      onClick={onToggle}
    >
      {label}
    </button>
  );
}

function YesNo({
  question,
  value,
  onChange,
}: {
  question: string;
  value: boolean | null;
  onChange: (value: boolean) => void;
}) {
  return (
    <div className="champ">
      <p className="champ__question">{question}</p>
      <div className="chips" role="radiogroup" aria-label={question}>
        <Chip checked={value === true} onToggle={() => onChange(true)} label={t.etape4.oui} radio />
        <Chip
          checked={value === false}
          onToggle={() => onChange(false)}
          label={t.etape4.non}
          radio
        />
      </div>
    </div>
  );
}

function StepActions({ onNext, onSkip }: { onNext: () => void; onSkip: () => void }): ReactNode {
  return (
    <>
      <button className="bouton" type="button" onClick={onNext}>
        {fr.commun.continuer}
      </button>
      <button className="lien" type="button" onClick={onSkip}>
        {fr.commun.passerEtape}
      </button>
    </>
  );
}
