import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formatBytes, plural } from "../domain/format";
import { titleKey } from "../domain/filename";
import type { Series, Volume, VolumeKind } from "../domain/types";
import { fractionRead, nextToRead, volumeLabel } from "../domain/volumes";
import { deleteVolume, downloadVolume, freeVolume, uploadVolume, useCloud } from "../lib/cloud";
import { coverOf, isOffline, liveSeries, patch, put, useStore, volumesOf } from "../lib/store";
import { useSync } from "../lib/sync";
import { Cover, Segmented, Tone } from "../ui/bits";
import { Dialog } from "../ui/Dialog";
import { DIRECTIONS } from "../ui/directions";
import { Icon } from "../ui/Icon";

function setFinished(volume: Volume, finished: boolean, timesRead: number) {
  return put("progress", {
    id: volume.id,
    page: 0,
    finished,
    times_read: finished ? Math.max(1, timesRead) : timesRead,
    last_read_at: finished ? new Date().toISOString() : null,
  });
}

export function SeriesPage({ onImport }: { onImport: () => void }) {
  const { id } = useParams();
  const s = useStore();
  const navigate = useNavigate();
  const { session } = useSync();
  const [editing, setEditing] = useState(false);
  const [editVolume, setEditVolume] = useState<Volume | null>(null);
  const [confirm, setConfirm] = useState<{
    text: string;
    volumes: Volume[];
    series?: Series;
  } | null>(null);

  const series = s.series.get(id ?? "");
  if (!series || series.deleted) {
    return (
      <section className="empty">
        <h1>Série introuvable</h1>
        <p>Elle a peut-être été supprimée depuis un autre appareil.</p>
        <Link className="btn primary" to="/">
          Retour à la bibliothèque
        </Link>
      </section>
    );
  }
  const volumes = volumesOf(s, series.id);
  const next = nextToRead(volumes, (v) => s.progress.get(v));
  const started = next && (s.progress.get(next.id)?.page ?? 0) > 0;
  const bytes = volumes.reduce((n, v) => n + v.bytes, 0);
  const missing = volumes.filter((v) => v.in_cloud && !isOffline(s, v));
  const freeable = volumes.filter((v) => v.in_cloud && (s.local.get(v.id) ?? 0) > 0);

  const remove = async () => {
    if (!confirm) return;
    for (const v of confirm.volumes) await deleteVolume(v.id);
    if (confirm.series) {
      await patch("series", confirm.series.id, { deleted: true });
      void navigate("/");
    }
    setConfirm(null);
  };

  return (
    <>
      <section className="series-head">
        <Cover volume={coverOf(s, series)} title={series.title} />
        <div>
          <h1>{series.title}</h1>
          {series.author && <p className="author">{series.author}</p>}
          <p>
            {plural(volumes.length, "tome")}, {formatBytes(bytes)}
          </p>
          {series.description && <p className="description">{series.description}</p>}
          {series.tags.length > 0 && (
            <ul className="tags">
              {series.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
          <div className="actions">
            {next && (
              <Link className="btn primary" to={`/lire/${next.id}`}>
                {started ? "Reprendre" : "Lire"} {volumeLabel(next).toLowerCase()}
              </Link>
            )}
            <button
              className="icon-btn"
              aria-label="Favori"
              aria-pressed={series.favorite}
              onClick={() => void patch("series", series.id, { favorite: !series.favorite })}
            >
              <Icon name="heart" filled={series.favorite} />
            </button>
            <button
              className="icon-btn"
              aria-label="Modifier la série"
              onClick={() => setEditing(true)}
            >
              <Icon name="edit" />
            </button>
            <button className="icon-btn" aria-label="Ajouter des tomes" onClick={onImport}>
              <Icon name="plus" />
            </button>
          </div>
        </div>
      </section>

      <Segmented
        label="Sens de lecture"
        value={series.direction}
        options={DIRECTIONS}
        onChange={(direction) => void patch("series", series.id, { direction })}
      />

      <ul className="volumes">
        {volumes.map((v) => (
          <VolumeRow
            key={v.id}
            volume={v}
            onEdit={() => setEditVolume(v)}
            onDelete={() =>
              setConfirm({
                text: `Supprimer ${volumeLabel(v)} de tous tes appareils ? Il faudra réimporter le PDF pour le retrouver.`,
                volumes: [v],
              })
            }
          />
        ))}
      </ul>

      <div className="bulk">
        <button
          className="btn"
          onClick={() => {
            const all = volumes.every((v) => s.progress.get(v.id)?.finished);
            for (const v of volumes)
              void setFinished(v, !all, s.progress.get(v.id)?.times_read ?? 0);
          }}
        >
          {volumes.every((v) => s.progress.get(v.id)?.finished)
            ? "Tout marquer comme non lu"
            : "Tout marquer comme lu"}
        </button>
        {session && missing.length > 0 && (
          <button
            className="btn"
            onClick={() =>
              void (async () => {
                for (const v of missing) await downloadVolume(v.id);
              })()
            }
          >
            Tout garder hors ligne
          </button>
        )}
        {freeable.length > 0 && (
          <button className="btn" onClick={() => freeable.forEach((v) => void freeVolume(v.id))}>
            Libérer la place sur cet appareil
          </button>
        )}
        <button
          className="btn danger"
          onClick={() =>
            setConfirm({
              text: `Supprimer « ${series.title} » et ses ${plural(volumes.length, "tome")} de tous tes appareils ?`,
              volumes,
              series,
            })
          }
        >
          Supprimer la série
        </button>
      </div>

      {editing && <EditSeries series={series} onClose={() => setEditing(false)} />}
      {editVolume && <EditVolume volume={editVolume} onClose={() => setEditVolume(null)} />}
      {confirm && (
        <Dialog title="Supprimer" onClose={() => setConfirm(null)}>
          <p>{confirm.text}</p>
          <div className="actions end">
            <button className="btn" onClick={() => setConfirm(null)}>
              Annuler
            </button>
            <button className="btn danger" onClick={() => void remove()}>
              Supprimer
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

function VolumeRow(props: { volume: Volume; onEdit: () => void; onDelete: () => void }) {
  const v = props.volume;
  const s = useStore();
  const cloud = useCloud();
  const { session } = useSync();
  const p = s.progress.get(v.id);
  const transfer = cloud.transfers.get(v.id);
  const offline = isOffline(s, v);
  const reading = p && !p.finished && p.page > 0;
  const label = volumeLabel(v);

  const where = transfer
    ? `${transfer.kind === "up" ? "Envoi" : "Téléchargement"} ${transfer.done}/${transfer.total}`
    : cloud.failed.has(v.id)
      ? "Transfert interrompu"
      : v.in_cloud
        ? offline
          ? "Hors ligne et en ligne"
          : "En ligne"
        : offline
          ? "Sur cet appareil"
          : "Sur un autre appareil";

  return (
    <li>
      <Link to={`/lire/${v.id}`} className="volume-link">
        <Cover volume={v} title={label} />
        <div>
          <strong>
            {label}
            {v.number !== null && v.title && <em>{v.title}</em>}
          </strong>
          <small>
            {p?.finished
              ? p.times_read > 1
                ? `Lu ${p.times_read} fois`
                : "Lu"
              : reading
                ? `Page ${p.page + 1} sur ${v.page_count}`
                : plural(v.page_count, "page")}
            <span className="where">{where}</span>
          </small>
          <Tone value={fractionRead(v, p)} label={`Avancement de ${label}`} />
        </div>
      </Link>
      <details className="menu" onClick={(e) => closeMenu(e.currentTarget, e.target)}>
        <summary className="icon-btn" aria-label={`Actions pour ${label}`}>
          <Icon name="more" />
        </summary>
        <div>
          <button onClick={() => void setFinished(v, !p?.finished, p?.times_read ?? 0)}>
            <Icon name="check" />
            {p?.finished ? "Marquer comme non lu" : "Marquer comme lu"}
          </button>
          {session && v.in_cloud && !offline && (
            <button onClick={() => void downloadVolume(v.id)}>
              <Icon name="down" />
              Garder hors ligne
            </button>
          )}
          {session && !v.in_cloud && offline && !transfer && (
            <button onClick={() => void uploadVolume(v.id)}>
              <Icon name="cloud" />
              Mettre en ligne
            </button>
          )}
          {v.in_cloud && (s.local.get(v.id) ?? 0) > 0 && (
            <button onClick={() => void freeVolume(v.id)}>
              <Icon name="close" />
              Retirer de cet appareil
            </button>
          )}
          <button onClick={() => void patch("series", v.series_id, { cover_volume_id: v.id })}>
            <Icon name="shelf" />
            Utiliser comme couverture
          </button>
          <button onClick={props.onEdit}>
            <Icon name="edit" />
            Modifier
          </button>
          <button onClick={props.onDelete}>
            <Icon name="trash" />
            Supprimer
          </button>
        </div>
      </details>
    </li>
  );
}

function closeMenu(menu: HTMLDetailsElement, target: EventTarget) {
  if (target instanceof Element && target.closest("div button")) menu.open = false;
}

const text = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim() : "";
};

function EditSeries({ series, onClose }: { series: Series; onClose: () => void }) {
  const save = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void patch("series", series.id, {
      title: text(f, "title") || series.title,
      author: text(f, "author"),
      description: text(f, "description"),
      tags: text(f, "tags")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    });
    onClose();
  };
  return (
    <Dialog title="Modifier la série" onClose={onClose}>
      <form className="form" onSubmit={save}>
        <label>
          Titre
          <input name="title" required defaultValue={series.title} />
        </label>
        <label>
          Auteur
          <input name="author" defaultValue={series.author} />
        </label>
        <label>
          Étiquettes, séparées par des virgules
          <input name="tags" defaultValue={series.tags.join(", ")} />
        </label>
        <label>
          Résumé
          <textarea name="description" rows={4} defaultValue={series.description} />
        </label>
        <button className="btn primary">Enregistrer</button>
      </form>
    </Dialog>
  );
}

function EditVolume({ volume, onClose }: { volume: Volume; onClose: () => void }) {
  const s = useStore();
  const all = liveSeries(s);
  const save = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const wanted = text(f, "series");
    let target = all.find((x) => titleKey(x.title) === titleKey(wanted));
    if (!target && wanted) {
      const now = new Date().toISOString();
      const from = s.series.get(volume.series_id)!;
      target = {
        ...from,
        id: crypto.randomUUID(),
        title: wanted,
        author: "",
        description: "",
        tags: [],
        favorite: false,
        cover_volume_id: null,
        created_at: now,
        updated_at: now,
      };
      await put("series", target);
    }
    const n = text(f, "number").replace(",", ".");
    await patch("volumes", volume.id, {
      series_id: target?.id ?? volume.series_id,
      kind: text(f, "kind") as VolumeKind,
      number: n && !Number.isNaN(Number(n)) ? Number(n) : null,
      title: text(f, "title"),
    });
    onClose();
  };
  return (
    <Dialog title={`Modifier ${volumeLabel(volume).toLowerCase()}`} onClose={onClose}>
      <form className="form" onSubmit={(e) => void save(e)}>
        <label>
          Série
          <input
            name="series"
            list="series-list"
            defaultValue={s.series.get(volume.series_id)?.title}
          />
        </label>
        <datalist id="series-list">
          {all.map((x) => (
            <option key={x.id} value={x.title} />
          ))}
        </datalist>
        <div className="form-row">
          <label>
            Type
            <select name="kind" defaultValue={volume.kind}>
              <option value="volume">Tome</option>
              <option value="chapter">Chapitre</option>
              <option value="other">Hors-série</option>
            </select>
          </label>
          <label>
            Numéro
            <input
              name="number"
              inputMode="decimal"
              defaultValue={volume.number === null ? "" : String(volume.number)}
            />
          </label>
        </div>
        <label>
          Titre du tome
          <input name="title" defaultValue={volume.title} />
        </label>
        <button className="btn primary">Enregistrer</button>
      </form>
    </Dialog>
  );
}
