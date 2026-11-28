import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { resendRemainingSeconds } from "../../domain/resend-countdown";
import { fr } from "../../i18n/fr";
import { siteUrl, supabase } from "../../lib/supabase";
import { useAuth } from "./auth-context";

export function ConfirmEmailScreen() {
  const navigate = useNavigate();
  const { session } = useAuth();
  const location = useLocation();
  const email = (location.state as { email?: string } | null)?.email;

  const [sentAt, setSentAt] = useState(() => performance.now());
  const [now, setNow] = useState(() => performance.now());
  const [resent, setResent] = useState(false);
  const [error, setError] = useState<string>();

  useEffect(() => {
    const interval = setInterval(() => setNow(performance.now()), 500);
    return () => clearInterval(interval);
  }, []);

  // L'email a été confirmé sur cet appareil : la session arrive toute seule.
  useEffect(() => {
    if (session) void navigate("/", { replace: true });
  }, [session, navigate]);

  if (!email) return <Navigate to="/bienvenue" replace />;

  const remaining = resendRemainingSeconds(sentAt, now);

  async function resend() {
    if (!email) return;
    setError(undefined);
    setResent(false);
    const { error: resendError } = await supabase.auth.resend({
      type: "signup",
      email,
      options: { emailRedirectTo: siteUrl() },
    });
    if (resendError) {
      setError(fr.commun.erreurInattendue);
      return;
    }
    setResent(true);
    setSentAt(performance.now());
  }

  return (
    <main className="ecran ecran--centre">
      <h1>{fr.confirmationEmail.titre}</h1>
      <p>{fr.confirmationEmail.corps(email)}</p>
      <p className="app__accroche">{fr.confirmationEmail.consigne}</p>
      <button
        className="bouton bouton--secondaire"
        type="button"
        disabled={remaining > 0}
        onClick={() => void resend()}
      >
        {remaining > 0
          ? fr.confirmationEmail.renvoyerDans(remaining)
          : fr.confirmationEmail.renvoyer}
      </button>
      {resent && <p role="status">{fr.confirmationEmail.renvoye}</p>}
      {error && (
        <p className="formulaire__erreur" role="alert">
          {error}
        </p>
      )}
    </main>
  );
}
