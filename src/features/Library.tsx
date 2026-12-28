import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { plural } from "../domain/format";
import { titleKey } from "../domain/filename";
import type { Series } from "../domain/types";
import { fractionRead, nextToRead, volumeLabel } from "../domain/volumes";
import { usePageUrl } from "../lib/pageCache";
import { coverOf, liveSeries, useStore, volumesOf } from "../lib/store";
import { Cover, Tone } from "../ui/bits";
import { Icon } from "../ui/Icon";

type Filter = "all" | "reading" | "unread" | "done" | "favorite";
const FILTERS: [Filter, string][] = [
  ["all", "Tout"],
  ["reading", "En cours"],
  ["unread", "Pas commencé"],
  ["done", "Terminé"],
  ["favorite", "Favoris"],
];
type Sort = "recent" | "title" | "added";

export function Library({ onImport }: { onImport: () => void }) {
  const s = useStore();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [sort, setSort] = useState<Sort>("recent");

  const rows = useMemo(
    () =>
      liveSeries(s).map((series) => {
        const volumes = volumesOf(s, series.id);
        const read = volumes.reduce((n, v) => n + fractionRead(v, s.progress.get(v.id)), 0);
        const last = volumes.reduce((m, v) => {
          const at = s.progress.get(v.id)?.last_read_at ?? "";
          return at > m ? at : m;
        }, "");
        const added = volumes.reduce((m, v) => (v.created_at > m ? v.created_at : m), "");
        const done = volumes.length > 0 && read >= volumes.length;
        const left = volumes.filter((v) => !s.progress.get(v.id)?.finished).length;
        return { series, volumes, value: read / (volumes.length || 1), last, added, done, left };
      }),
    [s],
  );

  const q = titleKey(query);
  const shown = rows
    .filter(({ series, last, done }) => {
      if (filter === "favorite" && !series.favorite) return false;
      if (filter === "reading" && (!last || done)) return false;
      if (filter === "unread" && last) return false;
      if (filter === "done" && !done) return false;
      return (
        !q || [series.title, series.author, ...series.tags].some((t) => titleKey(t).includes(q))
      );
    })
    .sort((a, b) => {
      const byTitle = a.series.title.localeCompare(b.series.title, "fr", { numeric: true });
      if (sort === "title") return byTitle;
      if (sort === "added") return b.added.localeCompare(a.added) || byTitle;
      const at = (r: typeof a) => (r.last > r.added ? r.last : r.added);
      return at(b).localeCompare(at(a)) || byTitle;
    });

  if (!rows.length) {
    return (
      <section className="empty">
        <h1>Ta bibliothèque est vide</h1>
        <p>
          Ajoute tes PDF : le lecteur reconnaît la série et le numéro du tome d'après le nom du
          fichier, puis range tout seul.
        </p>
        <button className="btn primary" onClick={onImport}>
          <Icon name="plus" />
          Ajouter des PDF
        </button>
      </section>
    );
  }

  const current = [...rows]
    .filter((r) => r.last && !r.done)
    .sort((a, b) => b.last.localeCompare(a.last))[0];
  return (
    <>
      {current && !query && filter === "all" && <Resume series={current.series} />}
      <div className="toolbar">
        <label className="search">
          <Icon name="search" />
          <input
            type="search"
            placeholder="Titre, auteur, étiquette"
            aria-label="Rechercher"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        <label className="select">
          <span className="sr">Trier par</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="recent">Activité récente</option>
            <option value="title">Titre</option>
            <option value="added">Ajout récent</option>
          </select>
        </label>
      </div>
      <div className="chips" role="group" aria-label="Filtrer">
        {FILTERS.map(([value, text]) => (
          <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>
            {text}
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="covers">
          {shown.map(({ series, volumes, value, left }) => (
            <li key={series.id}>
              <Link to={`/serie/${series.id}`}>
                <Cover volume={coverOf(s, series)} title={series.title} />
                <Tone value={value} label={`Avancement de ${series.title}`} />
                <strong>{series.title}</strong>
                <small>
                  {left
                    ? `${left} à lire sur ${volumes.length}`
                    : volumes.length
                      ? "Tout est lu"
                      : "Aucun tome"}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nothing">Aucune série ne correspond. Change le filtre ou la recherche.</p>
      )}
    </>
  );
}

/** La page exacte où l'on s'est arrêté, en grande case. */
function Resume({ series }: { series: Series }) {
  const s = useStore();
  const volumes = volumesOf(s, series.id);
  const volume = nextToRead(volumes, (id) => s.progress.get(id));
  if (!volume) return null;
  const page = Math.min(s.progress.get(volume.id)?.page ?? 0, volume.page_count - 1);
  return (
    <Link className="resume" to={`/lire/${volume.id}`}>
      <ResumeImage key={volume.id} volumeId={volume.id} page={page} />
      <div className="resume-text">
        <h1>{series.title}</h1>
        <p>
          {volumeLabel(volume)}, page {page + 1} sur {plural(volume.page_count, "page")}
        </p>
        <span className="btn primary">Reprendre la lecture</span>
      </div>
    </Link>
  );
}

function ResumeImage({ volumeId, page }: { volumeId: string; page: number }) {
  const volume = useStore().volumes.get(volumeId)!;
  const { url } = usePageUrl(volume, page);
  return <div className="resume-image">{url && <img src={url} alt="" />}</div>;
}
