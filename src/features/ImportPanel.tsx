import { useRef, useState } from "react";
import { formatBytes, plural } from "../domain/format";
import type { VolumeKind } from "../domain/types";
import {
  addFiles,
  clearFinished,
  editImport,
  removeImport,
  retryImport,
  startImports,
  useImports,
  type ImportItem,
} from "../lib/importer";
import { liveSeries, useStore } from "../lib/store";
import { Tone } from "../ui/bits";
import { Dialog } from "../ui/Dialog";
import { Icon } from "../ui/Icon";

export function ImportPanel({ onClose }: { onClose: () => void }) {
  const items = useImports();
  const s = useStore();
  const input = useRef<HTMLInputElement>(null);
  const drafts = items.filter((i) => i.status === "draft");
  const busy = items.some((i) => i.status === "running" || i.status === "waiting");

  return (
    <Dialog title="Ajouter des tomes" onClose={onClose}>
      <input
        ref={input}
        type="file"
        multiple
        hidden
        data-testid="fichiers"
        accept=".pdf,.cbz,.zip,application/pdf,application/zip,application/vnd.comicbook+zip"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          void addFiles(files);
        }}
      />
      <button className="drop" onClick={() => input.current?.click()}>
        <Icon name="plus" />
        <strong>Choisir des fichiers</strong>
        <span>PDF ou CBZ, plusieurs à la fois. Tu peux aussi les glisser ici.</span>
      </button>

      <datalist id="import-series">
        {liveSeries(s).map((x) => (
          <option key={x.id} value={x.title} />
        ))}
      </datalist>
      <ul className="imports">
        {items.map((i) => (
          <ImportRow key={i.id} item={i} />
        ))}
      </ul>

      {items.length > 0 && (
        <div className="actions end">
          {items.some((i) => i.status === "done") && (
            <button className="btn" onClick={clearFinished}>
              Effacer les terminés
            </button>
          )}
          {drafts.length > 0 ? (
            <button className="btn primary" onClick={startImports}>
              Importer {plural(drafts.length, "fichier")}
            </button>
          ) : (
            <button className="btn primary" onClick={onClose}>
              {busy ? "Continuer en arrière-plan" : "Voir la bibliothèque"}
            </button>
          )}
        </div>
      )}
      {busy && <p className="hint">Garde l'application ouverte jusqu'à la fin de l'import.</p>}
    </Dialog>
  );
}

function ImportRow({ item: i }: { item: ImportItem }) {
  const [password, setPassword] = useState("");
  const editable = i.status === "draft" || i.status === "waiting";
  return (
    <li>
      <div className="import-name">
        <span>{i.file.name}</span>
        <small>{formatBytes(i.file.size)}</small>
        {i.status !== "running" && (
          <button
            className="icon-btn"
            aria-label={`Retirer ${i.file.name}`}
            onClick={() => removeImport(i.id)}
          >
            <Icon name="close" />
          </button>
        )}
      </div>
      {editable && (
        <div className="import-fields">
          <label>
            Série
            <input
              list="import-series"
              value={i.series}
              onChange={(e) => editImport(i.id, { series: e.target.value })}
            />
          </label>
          <label>
            Type
            <select
              value={i.kind}
              onChange={(e) => editImport(i.id, { kind: e.target.value as VolumeKind })}
            >
              <option value="volume">Tome</option>
              <option value="chapter">Chapitre</option>
              <option value="other">Hors-série</option>
            </select>
          </label>
          <label>
            N°
            <input
              type="number"
              step="any"
              min="0"
              value={i.number ?? ""}
              onChange={(e) =>
                editImport(i.id, { number: e.target.value === "" ? null : Number(e.target.value) })
              }
            />
          </label>
        </div>
      )}
      {i.duplicate && editable && <p className="warn">Ce fichier est déjà dans ta bibliothèque.</p>}
      {i.status === "running" && (
        <>
          <Tone value={i.total ? i.done / i.total : 0} label={`Import de ${i.file.name}`} />
          <small>{i.total ? `Page ${i.done} sur ${i.total}` : "Ouverture du fichier"}</small>
        </>
      )}
      {i.status === "done" && <small className="ok">Ajouté à la bibliothèque</small>}
      {i.status === "error" && (
        <p className="warn">
          {i.error}{" "}
          <button className="link" onClick={() => retryImport(i.id)}>
            Réessayer
          </button>
        </p>
      )}
      {i.status === "password" && (
        <form
          className="import-fields"
          onSubmit={(e) => {
            e.preventDefault();
            retryImport(i.id, password);
          }}
        >
          <label>
            {i.password
              ? "Mot de passe refusé, réessaie"
              : "Ce PDF est protégé par un mot de passe"}
            <input
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </label>
          <button className="btn">Ouvrir</button>
        </form>
      )}
    </li>
  );
}
