import { useId, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { isValidEmail } from "../../domain/auth-validation";
import { fr } from "../../i18n/fr";
import { siteUrl, supabase } from "../../lib/supabase";

export function ForgotPasswordScreen() {
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string>();
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!isValidEmail(email)) {
      setError(fr.erreursFormulaire.emailInvalide);
      return;
    }
    setError(undefined);
    setSubmitting(true);
    // Même message que le compte existe ou non : on ne révèle rien (spec §1).
    await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() });
    setSubmitting(false);
    setSent(true);
  }

  if (sent) {
    return (
      <main className="ecran ecran--centre">
        <h1>{fr.motDePasseOublie.titre}</h1>
        <p role="status">{fr.motDePasseOublie.envoye}</p>
        <Link className="lien" to="/connexion">
          {fr.commun.retour}
        </Link>
      </main>
    );
  }

  return (
    <main className="ecran">
      <h1>{fr.motDePasseOublie.titre}</h1>
      <p className="app__accroche">{fr.motDePasseOublie.consigne}</p>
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
            aria-invalid={error ? true : undefined}
          />
          {error && (
            <p className="champ__erreur" role="alert">
              {error}
            </p>
          )}
        </div>
        <button className="bouton" type="submit" disabled={submitting}>
          {fr.motDePasseOublie.bouton}
        </button>
        <Link className="lien" to="/connexion">
          {fr.commun.retour}
        </Link>
      </form>
    </main>
  );
}
