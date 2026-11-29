// Onglet Courir : état vide clair tant que le lot Course (GPS) n'est pas livré.

import { Link } from "react-router-dom";
import { fr } from "../../i18n/fr";

export function RunScreen() {
  return (
    <main className="ecran">
      <h1>{fr.courirOnglet.titre}</h1>
      <div className="vide">
        <p className="vide__titre">{fr.courirOnglet.aVenir}</p>
        <p className="vide__detail">{fr.courirOnglet.detail}</p>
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
