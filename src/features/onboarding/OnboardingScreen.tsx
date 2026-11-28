import { useId, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { validateProfileBasics, type ProfileBasicsError } from "../../domain/auth-validation";
import { deriveLevel, type LevelTests } from "../../domain/level";
import { fr } from "../../i18n/fr";
import { supabase } from "../../lib/supabase";
import { useAuth } from "../auth/auth-context";

const TOTAL_STEPS = 4;
const t = fr.onboarding;

type Sex = "male" | "female";
type HealthKey = keyof typeof t.etape4.santeQuestions;

const ZONE_KEYS = Object.keys(t.etape2.zonesListe) as (keyof typeof t.etape2.zonesListe)[];
const EQUIPMENT_KEYS = Object.keys(
  t.etape4.materielListe,
) as (keyof typeof t.etape4.materielListe)[];
const HEALTH_KEYS = Object.keys(t.etape4.santeQuestions) as HealthKey[];
const DURATIONS = [15, 20, 30, 45] as const;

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
  const [silhouetteNow, setSilhouetteNow] = useState(2);
  const [silhouetteGoal, setSilhouetteGoal] = useState(2);
  const [zones, setZones] = useState<string[]>([]);
  const [tests, setTests] = useState({ pushups: "", squats: "", plank: "", run: "" });
  const [unknownLevel, setUnknownLevel] = useState(false);
  const [days, setDays] = useState<number[]>([]);
  const [duration, setDuration] = useState<number>(30);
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
          silhouette_now: silhouetteNow,
          silhouette_goal: silhouetteGoal,
          priority_zones: zones,
          availability: { days, duration_min: duration },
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
    await refreshProfile();
    void navigate("/", { replace: true });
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
        <div className="progression__barre" style={{ width: `${(step / TOTAL_STEPS) * 100}%` }} />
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
            <div className="chips">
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

      {step === 2 && (
        <section className="formulaire">
          <h1>{t.etape2.titre}</h1>
          <SilhouettePicker
            legend={t.etape2.actuelle}
            value={silhouetteNow}
            onChange={setSilhouetteNow}
          />
          <SilhouettePicker
            legend={t.etape2.visee}
            value={silhouetteGoal}
            onChange={setSilhouetteGoal}
          />
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.etape2.zones}</legend>
            <div className="chips">
              {ZONE_KEYS.map((zone) => {
                const checked = zones.includes(zone);
                const blocked = !checked && zones.length >= 3;
                return (
                  <Chip
                    key={zone}
                    checked={checked}
                    disabled={blocked}
                    onToggle={() =>
                      setZones(checked ? zones.filter((z) => z !== zone) : [...zones, zone])
                    }
                    label={t.etape2.zonesListe[zone]}
                  />
                );
              })}
            </div>
            {zones.length >= 3 && <p className="champ__aide">{t.etape2.zonesMax}</p>}
          </fieldset>
          <StepActions onNext={() => setStep(3)} onSkip={() => setStep(3)} />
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
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.etape4.jours}</legend>
            <div className="chips">
              {t.etape4.joursListe.map((jour, index) => (
                <Chip
                  key={jour}
                  checked={days.includes(index)}
                  onToggle={() =>
                    setDays(
                      days.includes(index) ? days.filter((d) => d !== index) : [...days, index],
                    )
                  }
                  label={jour}
                />
              ))}
            </div>
          </fieldset>
          <fieldset className="champ champ--fieldset">
            <legend className="champ__label">{t.etape4.duree}</legend>
            <div className="chips">
              {DURATIONS.map((d) => (
                <Chip
                  key={d}
                  checked={duration === d}
                  onToggle={() => setDuration(d)}
                  label={t.etape4.durees[d]}
                  radio
                />
              ))}
            </div>
          </fieldset>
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

function SilhouettePicker({
  legend,
  value,
  onChange,
}: {
  legend: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <fieldset className="champ champ--fieldset">
      <legend className="champ__label">{legend}</legend>
      <div className="chips" role="radiogroup" aria-label={legend}>
        {t.etape2.silhouettes.map((nom, index) => (
          <Chip
            key={nom}
            checked={value === index}
            onToggle={() => onChange(index)}
            label={nom}
            radio
          />
        ))}
      </div>
    </fieldset>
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
