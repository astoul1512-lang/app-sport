// Onglet Séances : état vide clair tant que le lot Séance guidée n'est pas livré,
// mais l'ajout au planning et la déclaration d'activité fonctionnent déjà.

import { Link } from "react-router-dom";
import { fr } from "../../i18n/fr";

export function SessionsScreen() {
  return (
    <main className="ecran">
      <h1>{fr.seancesOnglet.titre}</h1>
      <div className="vide">
        <p className="vide__titre">{fr.seancesOnglet.aVenir}</p>
        <p className="vide__detail">{fr.seancesOnglet.detail}</p>
      </div>
      <Link className="bouton" to="/ajouter-seance">
        {fr.commun.ajouterSeance}
      </Link>
      <Link className="bouton bouton--secondaire" to="/declarer-activite">
        {fr.commun.declarerActivite}
      </Link>
    </main>
  );
}
