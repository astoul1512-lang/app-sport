import { useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  isValidEmail,
  validatePassword,
  validateProfileBasics,
  type ProfileBasicsError,
} from "../../domain/auth-validation";
import { fr } from "../../i18n/fr";
import { PasswordField } from "../../components/PasswordField";
import { PlanningEditor } from "../../components/PlanningEditor";
import { parseAvailability, type DaySlot } from "../../domain/planning";
import { readSeanceSettings, type SeanceSettings } from "../../lib/seance-settings";
import { siteUrl, supabase } from "../../lib/supabase";
import { applyTheme, isTheme, type Theme } from "../../lib/theme";
import { useAuth } from "../auth/auth-context";

const t = fr.reglages;
const THEMES: Theme[] = ["dark", "light", "auto"];

export function SettingsScreen() {
  return (
    <main className="ecran">
      <h1>{t.titre}</h1>
      <ProfileSection />
      <PlanningSection />
      <SeancesSection />
      <DisplaySection />
      <AccountSection />
      <PrivacySection />
      <AboutSection />
      <Link className="lien" to="/accueil">
        {fr.commun.retour}
      </Link>
    </main>
  );
}

function ProfileSection() {
  const { profile, refreshProfile } = useAuth();
  const prenomId = useId();
  const anneeId = useId();
  const tailleId = useId();
  const [displayName, setDisplayName] = useState(profile?.display_name ?? "");
  const [birthYear, setBirthYear] = useState(profile?.birth_year?.toString() ?? "");
  const [heightCm, setHeightCm] = useState(profile?.height_cm?.toString() ?? "");
  const [errors, setErrors] = useState<ProfileBasicsError[]>([]);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();

  async function save() {
    if (!profile) return;
    setSaved(false);
    setError(undefined);
    // Poids et tour de taille vivent dans `measurements` : seuls les champs
    // du profil sont validés ici (bornes partagées avec l'onboarding).
    const result = validateProfileBasics({
      displayName,
      sex: profile.sex === "female" ? "female" : "male",
      birthYear: Number(birthYear),
      heightCm: Number(heightCm.replace(",", ".")),
      weightKg: 75,
      waistCm: 85,
    });
    setErrors(result.errors);
    if (!result.valid) return;

    const { error: updateError } = await supabase
      .from("profiles")
      .update({
        display_name: displayName.trim(),
        birth_year: Number(birthYear),
        height_cm: Number(heightCm.replace(",", ".")),
      })
      .eq("user_id", profile.user_id);
    if (updateError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    await refreshProfile();
    setSaved(true);
  }

  return (
    <section className="reglages__section">
      <h2>{t.profil.titre}</h2>
      <div className="champ">
        <label className="champ__label" htmlFor={prenomId}>
          {fr.onboarding.etape1.prenom}
        </label>
        <input
          id={prenomId}
          className="champ__input"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          autoComplete="given-name"
        />
        {errors.includes("display-name-required") && (
          <p className="champ__erreur" role="alert">
            {fr.erreursFormulaire.profil["display-name-required"]}
          </p>
        )}
      </div>
      <div className="champ">
        <label className="champ__label" htmlFor={anneeId}>
          {fr.onboarding.etape1.anneeNaissance}
        </label>
        <input
          id={anneeId}
          className="champ__input"
          inputMode="numeric"
          value={birthYear}
          onChange={(e) => setBirthYear(e.target.value)}
        />
        {errors.includes("birth-year-range") && (
          <p className="champ__erreur" role="alert">
            {fr.erreursFormulaire.profil["birth-year-range"]}
          </p>
        )}
      </div>
      <div className="champ">
        <label className="champ__label" htmlFor={tailleId}>
          {fr.onboarding.etape1.taille}
        </label>
        <input
          id={tailleId}
          className="champ__input"
          inputMode="decimal"
          value={heightCm}
          onChange={(e) => setHeightCm(e.target.value)}
        />
        {errors.includes("height-range") && (
          <p className="champ__erreur" role="alert">
            {fr.erreursFormulaire.profil["height-range"]}
          </p>
        )}
      </div>
      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
      {saved && <p role="status">{t.profil.enregistre}</p>}
      <button className="bouton bouton--secondaire" type="button" onClick={() => void save()}>
        {fr.commun.enregistrer}
      </button>
    </section>
  );
}

function PlanningSection() {
  const { profile, refreshProfile } = useAuth();
  const [slots, setSlots] = useState<DaySlot[]>(() =>
    parseAvailability(profile?.availability ?? null),
  );
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string>();

  async function save() {
    if (!profile) return;
    setSaved(false);
    setError(undefined);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ availability: slots })
      .eq("user_id", profile.user_id);
    if (updateError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    await refreshProfile();
    setSaved(true);
  }

  return (
    <section className="reglages__section">
      <h2>{t.planningSection.titre}</h2>
      <p className="champ__aide">{fr.planning.consigne}</p>
      <PlanningEditor slots={slots} onChange={setSlots} />
      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p role="status">
          {t.planningSection.enregistre} {t.planningSection.semaineProchaine}
        </p>
      )}
      <button className="bouton bouton--secondaire" type="button" onClick={() => void save()}>
        {fr.commun.enregistrer}
      </button>
    </section>
  );
}

function SeancesSection() {
  const { profile, refreshProfile } = useAuth();
  const settings = (profile?.settings ?? {}) as Record<string, unknown>;
  const current = readSeanceSettings(settings);
  const [error, setError] = useState<string>();

  async function update(patch: Partial<SeanceSettings>) {
    if (!profile) return;
    setError(undefined);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ settings: { ...settings, seance: { ...current, ...patch } } })
      .eq("user_id", profile.user_id);
    if (updateError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    await refreshProfile();
  }

  const s = t.seancesSection;
  return (
    <section className="reglages__section">
      <h2>{s.titre}</h2>
      <p className="champ__label">{s.voix}</p>
      <div className="chips" role="radiogroup" aria-label={s.voix}>
        {([true, false] as const).map((value) => (
          <button
            key={String(value)}
            type="button"
            role="radio"
            aria-checked={current.voice === value}
            className={`chip${current.voice === value ? " chip--actif" : ""}`}
            onClick={() => void update({ voice: value })}
          >
            {value ? s.voixOn : s.voixOff}
          </button>
        ))}
      </div>
      <p className="champ__label">{s.volume}</p>
      <div className="chips" role="radiogroup" aria-label={s.volume}>
        {(["coupe", "moyen", "fort"] as const).map((volume) => (
          <button
            key={volume}
            type="button"
            role="radio"
            aria-checked={current.volume === volume}
            className={`chip${current.volume === volume ? " chip--actif" : ""}`}
            onClick={() => void update({ volume })}
          >
            {s.volumes[volume]}
          </button>
        ))}
      </div>
      <p className="champ__label">{s.preparation}</p>
      <div className="chips" role="radiogroup" aria-label={s.preparation}>
        {([5, 10, 15] as const).map((seconds) => (
          <button
            key={seconds}
            type="button"
            role="radio"
            aria-checked={current.prepSeconds === seconds}
            className={`chip${current.prepSeconds === seconds ? " chip--actif" : ""}`}
            onClick={() => void update({ prepSeconds: seconds })}
          >
            {seconds} s
          </button>
        ))}
      </div>
      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function DisplaySection() {
  const { profile, refreshProfile } = useAuth();
  const settings = (profile?.settings ?? {}) as Record<string, unknown>;
  const current: Theme = isTheme(settings.theme) ? settings.theme : "dark";
  const [error, setError] = useState<string>();

  async function choose(theme: Theme) {
    if (!profile) return;
    setError(undefined);
    applyTheme(theme);
    const { error: updateError } = await supabase
      .from("profiles")
      .update({ settings: { ...settings, theme } })
      .eq("user_id", profile.user_id);
    if (updateError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    await refreshProfile();
  }

  return (
    <section className="reglages__section">
      <h2>{t.affichage.titre}</h2>
      <p className="champ__label">{t.affichage.theme}</p>
      <div className="chips" role="radiogroup" aria-label={t.affichage.theme}>
        {THEMES.map((theme) => (
          <button
            key={theme}
            type="button"
            role="radio"
            aria-checked={current === theme}
            className={`chip${current === theme ? " chip--actif" : ""}`}
            onClick={() => void choose(theme)}
          >
            {t.affichage.themes[theme]}
          </button>
        ))}
      </div>
      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
      <p className="champ__aide">{t.affichage.unites}</p>
    </section>
  );
}

function AccountSection() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const emailId = useId();
  const [newEmail, setNewEmail] = useState("");
  const [emailMessage, setEmailMessage] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [newPassword, setNewPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function changeEmail() {
    setEmailMessage(undefined);
    if (!isValidEmail(newEmail)) {
      setEmailError(fr.erreursFormulaire.emailInvalide);
      return;
    }
    setEmailError(undefined);
    const { error } = await supabase.auth.updateUser(
      { email: newEmail.trim() },
      { emailRedirectTo: siteUrl() },
    );
    if (error) {
      setEmailError(fr.commun.erreurInattendue);
      return;
    }
    setNewEmail("");
    setEmailMessage(t.compte.emailEnvoye);
  }

  async function changePassword() {
    setPasswordMessage(undefined);
    const check = validatePassword(newPassword);
    if (!check.valid) {
      setPasswordError(check.errors.map((code) => fr.erreursFormulaire.motDePasse[code]).join(" "));
      return;
    }
    setPasswordError(undefined);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setPasswordError(fr.commun.erreurInattendue);
      return;
    }
    setNewPassword("");
    setPasswordMessage(t.compte.motDePasseChange);
  }

  async function signOut() {
    await supabase.auth.signOut();
    void navigate("/", { replace: true });
  }

  async function deleteAccount() {
    setBusy(true);
    setDeleteError(undefined);
    const { error } = await supabase.rpc("delete_account");
    if (error) {
      setBusy(false);
      setDeleteError(fr.commun.erreurInattendue);
      return;
    }
    await supabase.auth.signOut();
    void navigate("/", { replace: true });
  }

  return (
    <section className="reglages__section">
      <h2>{t.compte.titre}</h2>
      {session?.user.email && (
        <p className="champ__aide">{t.compte.emailActuel(session.user.email)}</p>
      )}

      <div className="champ">
        <label className="champ__label" htmlFor={emailId}>
          {t.compte.nouvelEmail}
        </label>
        <input
          id={emailId}
          className="champ__input"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
          aria-invalid={emailError ? true : undefined}
        />
        {emailError && (
          <p className="champ__erreur" role="alert">
            {emailError}
          </p>
        )}
        {emailMessage && <p role="status">{emailMessage}</p>}
        <button
          className="bouton bouton--secondaire"
          type="button"
          onClick={() => void changeEmail()}
        >
          {t.compte.email}
        </button>
      </div>

      <div className="champ">
        <PasswordField
          label={t.compte.nouveauMotDePasse}
          value={newPassword}
          onChange={setNewPassword}
          autoComplete="new-password"
          hint={fr.inscription.aideMotDePasse}
          error={passwordError}
        />
        {passwordMessage && <p role="status">{passwordMessage}</p>}
        <button
          className="bouton bouton--secondaire"
          type="button"
          onClick={() => void changePassword()}
        >
          {t.compte.motDePasse}
        </button>
      </div>

      <button className="bouton bouton--secondaire" type="button" onClick={() => void signOut()}>
        {t.compte.deconnexion}
      </button>

      {!confirmDelete ? (
        <button
          className="bouton bouton--danger"
          type="button"
          onClick={() => setConfirmDelete(true)}
        >
          {t.compte.suppression}
        </button>
      ) : (
        <div className="reglages__danger" role="alertdialog" aria-label={t.compte.suppression}>
          <p className="formulaire__erreur">{t.compte.suppressionAvertissement}</p>
          {deleteError && (
            <p className="formulaire__erreur" role="alert">
              {deleteError}
            </p>
          )}
          <button
            className="bouton bouton--danger"
            type="button"
            disabled={busy}
            onClick={() => void deleteAccount()}
          >
            {t.compte.suppressionConfirmer}
          </button>
          <button
            className="bouton bouton--secondaire"
            type="button"
            onClick={() => setConfirmDelete(false)}
          >
            {t.compte.suppressionAnnuler}
          </button>
        </div>
      )}
    </section>
  );
}

function PrivacySection() {
  const { session } = useAuth();
  const [error, setError] = useState<string>();

  async function exportData() {
    if (!session) return;
    setError(undefined);
    const [profiles, measurements, programs, sessions, setLogs, runs] = await Promise.all([
      supabase.from("profiles").select("*"),
      supabase.from("measurements").select("*"),
      supabase.from("programs").select("*"),
      supabase.from("sessions").select("*"),
      supabase.from("set_logs").select("*"),
      supabase.from("runs").select("*"),
    ]);
    const results = [profiles, measurements, programs, sessions, setLogs, runs];
    if (results.some((r) => r.error)) {
      setError(t.confidentialite.exportErreur);
      return;
    }
    const payload = {
      exported_at: new Date().toISOString(),
      email: session.user.email,
      profile: profiles.data,
      measurements: measurements.data,
      programs: programs.data,
      sessions: sessions.data,
      set_logs: setLogs.data,
      runs: runs.data,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `app-sport-export-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    // Révocation différée : immédiate, elle peut casser le téléchargement sur Safari iOS.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <section className="reglages__section">
      <h2>{t.confidentialite.titre}</h2>
      <button className="bouton bouton--secondaire" type="button" onClick={() => void exportData()}>
        {t.confidentialite.exporter}
      </button>
      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
      <Link className="lien" to="/confidentialite">
        {t.confidentialite.politique}
      </Link>
      <Link className="lien" to="/cgu">
        {t.confidentialite.cgu}
      </Link>
    </section>
  );
}

function AboutSection() {
  return (
    <section className="reglages__section">
      <h2>{t.aPropos.titre}</h2>
      <p className="champ__aide">{fr.app.version(__APP_VERSION__)}</p>
      <p className="champ__aide">{t.aPropos.credits}</p>
      <p className="champ__aide">{t.aPropos.sources}</p>
    </section>
  );
}
