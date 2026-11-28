import { useRegisterSW } from "virtual:pwa-register/react";
import { fr } from "./i18n/fr";
import "./App.css";

export function App() {
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  return (
    <main className="app">
      {needRefresh && (
        <div className="maj" role="status">
          <span>{fr.miseAJour.disponible}</span>
          <button className="maj__bouton" onClick={() => void updateServiceWorker(true)}>
            {fr.miseAJour.recharger}
          </button>
        </div>
      )}
      <h1 className="app__titre">
        App <span className="app__titre-accent">Sport</span>
      </h1>
      <p className="app__accroche">{fr.app.accroche}</p>
      <p className="app__version">{fr.app.version(__APP_VERSION__)}</p>
    </main>
  );
}
