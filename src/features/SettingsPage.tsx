import { useEffect, useState, type FormEvent } from "react";
import { formatBytes } from "../domain/format";
import { CLOUD_LIMIT, cloudBytes, signOut, uploadPending, useCloud } from "../lib/cloud";
import { setSettings, useSettings } from "../lib/settings";
import { useStore, wipeDevice } from "../lib/store";
import { siteUrl, supabase } from "../lib/supabase";
import { setSync, syncNow, useSync } from "../lib/sync";
import { Segmented, Toggle, Tone } from "../ui/bits";
import { Dialog } from "../ui/Dialog";
import { DIRECTIONS } from "../ui/directions";

export function SettingsPage() {
  const st = useSettings();
  return (
    <>
      <h1>Réglages</h1>
      <h2>Compte et synchronisation</h2>
      <Account />
      <h2>Stockage</h2>
      <Storage />
      <h2>Import</h2>
      <Segmented
        label="Sens de lecture des nouvelles séries"
        value={st.defaultDirection}
        options={DIRECTIONS}
        onChange={(defaultDirection) => setSettings({ defaultDirection })}
      />
      <Segmented
        label="Qualité des pages"
        value={st.quality}
        options={[
          ["light", "Légère"],
          ["standard", "Normale"],
          ["max", "Maximale"],
        ]}
        onChange={(quality) => setSettings({ quality })}
      />
      <p className="hint">
        Légère prend environ moitié moins de place que Normale. Le choix vaut pour les prochains
        imports.
      </p>
      <h2>Application</h2>
      <Toggle
        label="Garder l'écran allumé pendant la lecture"
        value={st.keepAwake}
        onChange={(keepAwake) => setSettings({ keepAwake })}
      />
      <Toggle
        label="Animer les changements de page"
        value={st.animate}
        onChange={(animate) => setSettings({ animate })}
      />
      <p className="hint">Version {__APP_VERSION__}</p>
    </>
  );
}

function Account() {
  const sync = useSync();
  const [mode, setMode] = useState<"in" | "forgot">("in");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [leaving, setLeaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const get = (k: string) => {
      const v = f.get(k);
      return typeof v === "string" ? v : "";
    };
    setBusy(true);
    setMessage("");
    try {
      if (sync.recovery) {
        const { error } = await supabase.auth.updateUser({ password: get("password") });
        if (error)
          return setMessage(
            "Mot de passe refusé : choisis-en un plus long, et différent de l'ancien.",
          );
        setSync({ recovery: false });
        return setMessage("Nouveau mot de passe enregistré.");
      }
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(get("email").trim(), {
          redirectTo: siteUrl(),
        });
        return setMessage(
          error
            ? "L'email n'est pas parti. Réessaie dans quelques minutes."
            : "Si un compte existe à cette adresse, un lien vient d'être envoyé.",
        );
      }
      const { error } = await supabase.auth.signInWithPassword({
        email: get("email").trim(),
        password: get("password"),
      });
      if (error)
        setMessage(
          error.status === 400
            ? "Email ou mot de passe incorrect."
            : "Le serveur ne répond pas. Réessaie dans un instant.",
        );
    } finally {
      setBusy(false);
    }
  };

  if (sync.session && !sync.recovery) {
    const text =
      sync.status === "syncing"
        ? "Synchronisation en cours"
        : sync.status === "other-account"
          ? "Cet appareil contient la bibliothèque d'un autre compte. Déconnecte-toi en l'effaçant pour changer."
          : sync.status === "error"
            ? "Le serveur ne répond pas. Tes lectures sont gardées ici et partiront au prochain essai."
            : sync.lastSync
              ? `À jour à ${new Date(sync.lastSync).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`
              : "En attente de connexion";
    return (
      <div className="panel">
        <p>
          <strong>{sync.session.user.email}</strong>
          <br />
          {text}
        </p>
        {message && <p className="ok">{message}</p>}
        <div className="actions">
          <button className="btn" onClick={() => void syncNow()}>
            Synchroniser
          </button>
          <button className="btn" onClick={() => setLeaving(true)}>
            Se déconnecter
          </button>
        </div>
        {leaving && (
          <Dialog title="Se déconnecter" onClose={() => setLeaving(false)}>
            <p>
              Garder la bibliothèque sur cet appareil ? Si tu l'effaces, les tomes qui ne sont pas
              encore en ligne seront perdus.
            </p>
            <div className="actions end">
              <button className="btn danger" onClick={() => void signOut().then(wipeDevice)}>
                Effacer et se déconnecter
              </button>
              <button className="btn primary" onClick={() => void signOut()}>
                Garder et se déconnecter
              </button>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  if (!sync.known) return <div className="panel">Lecture de ta connexion</div>;
  if (sync.account && !sync.recovery) {
    return (
      <div className="panel">
        <p>
          <strong>{sync.account}</strong>
          <br />
          Tu es connecté. Le serveur ne répond pas encore, la synchronisation reprendra toute seule.
        </p>
        <div className="actions">
          <button className="btn" onClick={() => void syncNow()}>
            Réessayer
          </button>
          <button className="link" onClick={() => void signOut()}>
            Se déconnecter
          </button>
        </div>
      </div>
    );
  }

  return (
    <form className="panel form" onSubmit={(e) => void submit(e)}>
      <p>
        {sync.recovery
          ? "Choisis ton nouveau mot de passe."
          : mode === "forgot"
            ? "Indique ton email pour recevoir un lien."
            : "Connecte-toi pour retrouver tes tomes et ta page sur tous tes appareils. Sans compte, tout reste sur celui-ci."}
      </p>
      {!sync.recovery && (
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
      )}
      {(sync.recovery || mode === "in") && (
        <label>
          Mot de passe
          <input
            name="password"
            type="password"
            minLength={sync.recovery ? 8 : undefined}
            autoComplete={sync.recovery ? "new-password" : "current-password"}
            required
          />
        </label>
      )}
      {message && <p role="status">{message}</p>}
      <div className="actions">
        <button className="btn primary" disabled={busy}>
          {sync.recovery ? "Enregistrer" : mode === "in" ? "Se connecter" : "Recevoir le lien"}
        </button>
        {!sync.recovery && (
          <button
            type="button"
            className="link"
            onClick={() => {
              setMessage("");
              setMode(mode === "in" ? "forgot" : "in");
            }}
          >
            {mode === "in" ? "Mot de passe oublié" : "Revenir à la connexion"}
          </button>
        )}
      </div>
    </form>
  );
}

function Storage() {
  const st = useSettings();
  const s = useStore();
  const cloud = useCloud();
  const { session } = useSync();
  const [device, setDevice] = useState<StorageEstimate | null>(null);
  useEffect(() => {
    void navigator.storage?.estimate?.().then(setDevice);
  }, [s.local]);
  const online = cloudBytes();
  return (
    <div className="panel">
      <p>
        <strong>En ligne</strong> : {formatBytes(online)} sur {formatBytes(CLOUD_LIMIT)}
      </p>
      <Tone value={Math.min(1, online / CLOUD_LIMIT)} label="Stockage en ligne utilisé" />
      {cloud.full && (
        <p className="warn">
          L'espace en ligne est plein. Les nouveaux tomes restent sur cet appareil. Supprime des
          tomes déjà lus pour refaire de la place.
        </p>
      )}
      {device?.usage !== undefined && (
        <p>
          <strong>Sur cet appareil</strong> : {formatBytes(device.usage)}
        </p>
      )}
      <Toggle
        label="Mettre en ligne les tomes importés"
        hint={session ? undefined : "Actif dès que tu es connecté"}
        value={st.autoUpload}
        onChange={(autoUpload) => {
          setSettings({ autoUpload });
          if (autoUpload) void uploadPending();
        }}
      />
      <Toggle
        label="Garder hors ligne les pages déjà lues"
        value={st.keepRead}
        onChange={(keepRead) => setSettings({ keepRead })}
      />
    </div>
  );
}
