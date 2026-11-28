import { useId, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { isValidEmail, validatePassword } from "../../domain/auth-validation";
import { fr } from "../../i18n/fr";
import { PasswordField } from "../../components/PasswordField";
import { siteUrl, supabase } from "../../lib/supabase";

export function SignUpScreen() {
  const navigate = useNavigate();
  const emailId = useId();
  const consentId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const next: typeof errors = {};
    if (!isValidEmail(email)) next.email = fr.erreursFormulaire.emailInvalide;
    const passwordCheck = validatePassword(password);
    if (!passwordCheck.valid) {
      next.password = passwordCheck.errors
        .map((code) => fr.erreursFormulaire.motDePasse[code])
        .join(" ");
    }
    if (!consent) next.form = fr.inscription.consentementRequis;
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        emailRedirectTo: siteUrl(),
        data: { consent: "true" },
      },
    });
    setSubmitting(false);

    if (error) {
      setErrors({ form: fr.commun.erreurInattendue });
      return;
    }
    // Email déjà confirmé chez Supabase : user renvoyé sans nouvelle identité.
    if (data.user && data.user.identities?.length === 0) {
      setErrors({ form: fr.inscription.emailDejaUtilise });
      return;
    }
    void navigate("/confirmation-email", { state: { email: email.trim() } });
  }

  return (
    <main className="ecran">
      <h1>{fr.inscription.titre}</h1>
      <form className="formulaire" onSubmit={(event) => void onSubmit(event)} noValidate>
        <div className="champ">
          <label className="champ__label" htmlFor={emailId}>
            {fr.champs.email}
          </label>
          <input
            id={emailId}
            className="champ__input"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            inputMode="email"
            aria-invalid={errors.email ? true : undefined}
          />
          {errors.email && (
            <p className="champ__erreur" role="alert">
              {errors.email}
            </p>
          )}
        </div>

        <PasswordField
          label={fr.champs.motDePasse}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={fr.inscription.aideMotDePasse}
          error={errors.password}
        />

        <div className="consentement">
          <input
            id={consentId}
            type="checkbox"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
          />
          <label htmlFor={consentId}>
            {fr.inscription.consentementDebut}
            {fr.inscription.consentementSuite}{" "}
            <Link to="/confidentialite">{fr.inscription.lirePolitique}</Link> ·{" "}
            <Link to="/cgu">{fr.inscription.lireCgu}</Link>
          </label>
        </div>

        {errors.form && (
          <p className="formulaire__erreur" role="alert">
            {errors.form}
          </p>
        )}

        <button className="bouton" type="submit" disabled={submitting}>
          {fr.inscription.bouton}
        </button>
        <Link className="lien" to="/bienvenue">
          {fr.commun.retour}
        </Link>
      </form>
    </main>
  );
}
