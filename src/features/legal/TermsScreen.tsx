import { Link } from "react-router-dom";
import { fr } from "../../i18n/fr";

// Page statique en français (spec compte §5).
export function TermsScreen() {
  return (
    <main className="ecran ecran--texte">
      <h1>Conditions d'utilisation</h1>

      <h2>Le service</h2>
      <p>
        App Sport propose des séances de sport guidées, un suivi de course à pied et un programme
        personnalisé. L'application est fournie telle quelle, sans garantie de disponibilité.
      </p>

      <h2>Pas un avis médical</h2>
      <p>
        App Sport n'est pas un dispositif médical et ne remplace pas l'avis d'un professionnel de
        santé. En cas de doute, de douleur inhabituelle ou de condition médicale, consulte un
        médecin avant de pratiquer. Tu restes responsable de l'adaptation de l'effort à ton état de
        forme.
      </p>

      <h2>Ton compte</h2>
      <p>
        Tu es responsable de la confidentialité de ton mot de passe. Tu peux supprimer ton compte à
        tout moment depuis les Réglages ; cette suppression est définitive.
      </p>

      <h2>Données personnelles</h2>
      <p>
        Le traitement de tes données est décrit dans la{" "}
        <Link to="/confidentialite">politique de confidentialité</Link>.
      </p>

      <Link className="lien" to="/">
        {fr.commun.retour}
      </Link>
    </main>
  );
}
