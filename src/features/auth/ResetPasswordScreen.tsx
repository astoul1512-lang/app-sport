import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { validatePassword } from "../../domain/auth-validation";
import { fr } from "../../i18n/fr";
import { PasswordField } from "../../components/PasswordField";
import { supabase } from "../../lib/supabase";
import { useAuth } from "./auth-context";

export function ResetPasswordScreen() {
  const navigate = useNavigate();
  const { ready, session } = useAuth();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  if (!ready) {
    return (
      <main className="ecran ecran--centre">
        <p role="status">{fr.commun.chargement}</p>
      </main>
    );
  }

  // Pas de session de récupération : le lien est périmé ou déjà utilisé.
  if (!session) {
    return (
      <main className="ecran ecran--centre">
        <h1>{fr.nouveauMotDePasse.titre}</h1>
        <p>{fr.nouveauMotDePasse.lienInvalide}</p>
        <Link className="bouton bouton--secondaire" to="/mot-de-passe-oublie">
          {fr.nouveauMotDePasse.redemander}
        </Link>
      </main>
    );
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const check = validatePassword(password);
    if (!check.valid) {
      setError(check.errors.map((code) => fr.erreursFormulaire.motDePasse[code]).join(" "));
      return;
    }
    setError(undefined);
    setSubmitting(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setSubmitting(false);
    if (updateError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    // La session de récupération est déjà active : connexion automatique (spec §1).
    void navigate("/", { replace: true });
  }

  return (
    <main className="ecran">
      <h1>{fr.nouveauMotDePasse.titre}</h1>
      <form className="formulaire" onSubmit={(event) => void onSubmit(event)} noValidate>
        <PasswordField
          label={fr.champs.motDePasse}
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          hint={fr.inscription.aideMotDePasse}
          error={error}
        />
        <button className="bouton" type="submit" disabled={submitting}>
          {fr.nouveauMotDePasse.bouton}
        </button>
      </form>
    </main>
  );
}
