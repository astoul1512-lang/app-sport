import { Link } from "react-router-dom";
import { fr } from "../../i18n/fr";
import { useAuth } from "../auth/auth-context";

export function HomeScreen() {
  const { profile } = useAuth();
  const prenom = profile?.display_name?.trim();

  return (
    <main className="ecran">
      <h1>{prenom ? fr.accueil.bonjour(prenom) : fr.accueil.bonjourSansPrenom}</h1>
      <p className="app__accroche">{fr.accueil.aVenir}</p>
      <Link className="bouton bouton--secondaire" to="/reglages">
        {fr.accueil.reglages}
      </Link>
    </main>
  );
}
