import { Link } from "react-router-dom";
import { fr } from "../../i18n/fr";

// Page statique en français (spec compte §5) : données de santé, RGPD.
export function PrivacyPolicyScreen() {
  return (
    <main className="ecran ecran--texte">
      <h1>Politique de confidentialité</h1>

      <h2>Quelles données ?</h2>
      <p>
        App Sport enregistre les données que tu saisis : prénom, sexe, année de naissance, taille,
        poids, tour de taille et autres mensurations, réponses au questionnaire santé, réglages,
        séances et courses. Le poids, les mensurations et le questionnaire santé sont des données de
        santé : elles ne sont enregistrées qu'avec ton consentement explicite, donné à
        l'inscription.
      </p>

      <h2>Qui peut les voir ?</h2>
      <p>
        Toi seul. Les données sont stockées chez Supabase (hébergement dans l'Union européenne,
        région Paris) et protégées par des règles d'accès strictes : chaque compte ne peut lire et
        modifier que ses propres données. Elles ne sont ni vendues, ni transmises à des tiers, ni
        utilisées pour de la publicité.
      </p>

      <h2>Tes droits</h2>
      <p>
        Depuis l'écran Réglages, tu peux à tout moment exporter toutes tes données (fichier JSON) ou
        supprimer ton compte. La suppression est immédiate et définitive : toutes tes données sont
        effacées en cascade.
      </p>

      <h2>Contact</h2>
      <p>
        Pour toute question sur tes données, utilise l'adresse email associée au compte propriétaire
        de l'application.
      </p>

      <Link className="lien" to="/">
        {fr.commun.retour}
      </Link>
    </main>
  );
}
