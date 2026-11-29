// Onglet Progrès : état vide clair tant que le lot Progrès n'est pas livré.

import { fr } from "../../i18n/fr";

export function ProgressScreen() {
  return (
    <main className="ecran">
      <h1>{fr.progresOnglet.titre}</h1>
      <div className="vide">
        <p className="vide__titre">{fr.progresOnglet.aVenir}</p>
        <p className="vide__detail">{fr.progresOnglet.detail}</p>
      </div>
    </main>
  );
}
