import { useId, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fr } from "../../i18n/fr";
import { PasswordField } from "../../components/PasswordField";
import { supabase } from "../../lib/supabase";

export function SignInScreen() {
  const navigate = useNavigate();
  const emailId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setSubmitting(true);
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setSubmitting(false);

    if (signInError) {
      if (signInError.code === "email_not_confirmed") {
        void navigate("/confirmation-email", { state: { email: email.trim() } });
        return;
      }
      // Message unique, qu'il s'agisse de l'email ou du mot de passe (spec §1).
      setError(fr.connexion.erreur);
      return;
    }
    void navigate("/", { replace: true });
  }

  return (
    <main className="ecran">
      <h1>{fr.connexion.titre}</h1>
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
          />
        </div>

        <PasswordField
          label={fr.champs.motDePasse}
          value={password}
          onChange={setPassword}
          autoComplete="current-password"
        />

        {error && (
          <p className="formulaire__erreur" role="alert">
            {error}
          </p>
        )}

        <button className="bouton" type="submit" disabled={submitting}>
          {fr.connexion.bouton}
        </button>
        <Link className="lien" to="/mot-de-passe-oublie">
          {fr.connexion.motDePasseOublie}
        </Link>
        <Link className="lien" to="/bienvenue">
          {fr.commun.retour}
        </Link>
      </form>
    </main>
  );
}
