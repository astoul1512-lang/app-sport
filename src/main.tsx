import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { App } from "./App";
import { Fallback } from "./ui/Fallback";
import { emptyTrash, uploadPending } from "./lib/cloud";
import { repairVolumes } from "./lib/repair";
import { loadAll } from "./lib/store";
import { supabase } from "./lib/supabase";
import { onSynced, startSync, syncNow } from "./lib/sync";

async function start() {
  // Demander au système de ne pas purger la bibliothèque ni la connexion.
  void navigator.storage?.persist?.();
  startSync();
  onSynced(() => void emptyTrash().then(uploadPending).then(repairVolumes));
  // Un lien « mot de passe oublié » arrive avec ses jetons après le # : les lire avant le routeur.
  if (location.hash.includes("access_token")) {
    await supabase.auth.getSession();
    history.replaceState(null, "", "#/reglages");
  }
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <Fallback>
        <App />
      </Fallback>
    </StrictMode>,
  );
  await loadAll();
  void syncNow().then(repairVolumes);
}

start().catch((e: unknown) => {
  console.error(e);
  document.getElementById("root")!.textContent =
    "Le stockage de ce navigateur est indisponible. Quitte la navigation privée, puis recharge la page.";
});
