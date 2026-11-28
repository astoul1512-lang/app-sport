import { Link } from "react-router-dom";
import { fr } from "../../i18n/fr";

export function WelcomeScreen() {
  return (
    <main className="ecran ecran--centre">
      <img
        className="bienvenue__icone"
        src={`${import.meta.env.BASE_URL}icons/icon-192.png`}
        alt=""
        width="96"
        height="96"
      />
      <h1 className="app__titre">
        App <span className="app__titre-accent">Sport</span>
      </h1>
      <p className="app__accroche">{fr.app.accroche}</p>
      <div className="bienvenue__actions">
        <Link className="bouton" to="/inscription">
          {fr.bienvenue.creerCompte}
        </Link>
        <Link className="bouton bouton--secondaire" to="/connexion">
          {fr.bienvenue.dejaCompte}
        </Link>
      </div>
      <p className="app__version">{fr.app.version(__APP_VERSION__)}</p>
    </main>
  );
}
