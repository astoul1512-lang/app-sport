import { useEffect, useState } from "react";
import { HashRouter, NavLink, Outlet, Route, Routes, useNavigate } from "react-router-dom";
import { useRegisterSW } from "virtual:pwa-register/react";
import { Activity } from "./features/Activity";
import { ImportPanel } from "./features/ImportPanel";
import { Library } from "./features/Library";
import { ReaderPage } from "./features/reader/Reader";
import { SeriesPage } from "./features/SeriesPage";
import { SettingsPage } from "./features/SettingsPage";
import { addFiles, useImports } from "./lib/importer";
import { useCloud } from "./lib/cloud";
import { useSettings } from "./lib/settings";
import { useStore } from "./lib/store";
import { useSync } from "./lib/sync";
import { Icon, type IconName } from "./ui/Icon";

const TABS: [string, IconName, string][] = [
  ["/", "shelf", "Bibliothèque"],
  ["/activite", "chart", "Activité"],
  ["/reglages", "gear", "Réglages"],
];

export function App() {
  const { theme } = useSettings();
  const { ready } = useStore();
  const [importing, setImporting] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Déposer des fichiers n'importe où ouvre l'import.
  useEffect(() => {
    const over = (e: DragEvent) => e.dataTransfer?.types.includes("Files") && e.preventDefault();
    const drop = (e: DragEvent) => {
      const files = [...(e.dataTransfer?.files ?? [])];
      if (!files.length) return;
      e.preventDefault();
      setImporting(true);
      void addFiles(files);
    };
    addEventListener("dragover", over);
    addEventListener("drop", drop);
    return () => {
      removeEventListener("dragover", over);
      removeEventListener("drop", drop);
    };
  }, []);

  if (!ready) return null;
  const openImport = () => setImporting(true);
  return (
    <HashRouter>
      <Recovery />
      <Routes>
        <Route path="/lire/:id" element={<ReaderPage />} />
        <Route element={<Shell onImport={openImport} />}>
          <Route path="/serie/:id" element={<SeriesPage onImport={openImport} />} />
          <Route path="/activite" element={<Activity />} />
          <Route path="/reglages" element={<SettingsPage />} />
          <Route path="*" element={<Library onImport={openImport} />} />
        </Route>
      </Routes>
      {importing && <ImportPanel onClose={() => setImporting(false)} />}
    </HashRouter>
  );
}

function Recovery() {
  const { recovery } = useSync();
  const navigate = useNavigate();
  useEffect(() => {
    if (recovery) void navigate("/reglages");
  }, [recovery, navigate]);
  return null;
}

function Shell({ onImport }: { onImport: () => void }) {
  const items = useImports();
  const { transfers } = useCloud();
  const {
    needRefresh: [stale],
    updateServiceWorker,
  } = useRegisterSW();
  const running = items.find((i) => i.status === "running");
  const waiting = items.filter((i) => i.status === "waiting").length;
  const sending = [...transfers.values()].find((t) => t.kind === "up");
  return (
    <div className="shell">
      <header className="masthead">
        <NavLink to="/" className="wordmark">
          Tanko
        </NavLink>
        <nav aria-label="Principale">
          {TABS.map(([to, icon, text]) => (
            <NavLink key={to} to={to} end>
              <Icon name={icon} />
              <span>{text}</span>
            </NavLink>
          ))}
        </nav>
        <button className="btn primary add" onClick={onImport}>
          <Icon name="plus" />
          <span>Ajouter</span>
        </button>
      </header>
      {running ? (
        <button className="notice" onClick={onImport}>
          Import de {running.series}, page {running.done} sur {running.total || "…"}
          {waiting > 0 && `, encore ${waiting} en attente`}
        </button>
      ) : (
        sending && (
          <p className="notice">
            Mise en ligne, page {sending.done} sur {sending.total}
          </p>
        )
      )}
      {stale && (
        <button className="notice" onClick={() => void updateServiceWorker(true)}>
          Une nouvelle version est prête. Toucher pour l'installer.
        </button>
      )}
      <main>
        <Outlet />
      </main>
    </div>
  );
}
