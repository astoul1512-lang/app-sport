import { useState } from "react";
import { Link } from "react-router-dom";
import { formatDuration, plural } from "../domain/format";
import { lastDays, streak, type DayTotal } from "../domain/stats";
import { volumeLabel } from "../domain/volumes";
import { useStore } from "../lib/store";

const longDay = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
const shortDay = (key: string) =>
  new Date(`${key}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" });

export function Activity() {
  const s = useStore();
  const today = new Date();
  const days = [...s.days.values()];
  const month = lastDays(days, today, 30);
  const seconds = days.reduce((n, d) => n + d.seconds, 0);
  const pages = days.reduce((n, d) => n + d.pages, 0);
  const finished = [...s.progress.values()].filter((p) => p.finished && s.volumes.has(p.id));
  const run = streak(days, today);

  const history = [...s.progress.values()]
    .filter((p) => p.last_read_at && s.volumes.get(p.id) && !s.volumes.get(p.id)!.deleted)
    .sort((a, b) => b.last_read_at!.localeCompare(a.last_read_at!))
    .slice(0, 15);
  const marks = [...s.bookmarks.values()]
    .filter((b) => !b.deleted && s.volumes.get(b.volume_id) && !s.volumes.get(b.volume_id)!.deleted)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const name = (id: string) => {
    const v = s.volumes.get(id)!;
    return `${s.series.get(v.series_id)?.title ?? ""}, ${volumeLabel(v).toLowerCase()}`;
  };

  return (
    <>
      <h1>Activité</h1>
      <dl className="figures">
        <div>
          <dt>Temps de lecture</dt>
          <dd>{formatDuration(seconds)}</dd>
        </div>
        <div>
          <dt>Pages lues</dt>
          <dd>{pages.toLocaleString("fr-FR")}</dd>
        </div>
        <div>
          <dt>Tomes terminés</dt>
          <dd>{finished.length}</dd>
        </div>
        <div>
          <dt>Jours d'affilée</dt>
          <dd>{run}</dd>
        </div>
      </dl>
      <h2>Pages lues ces 30 derniers jours</h2>
      <Columns days={month} />
      <h2>Marque-pages</h2>
      {marks.length ? (
        <ul className="lines">
          {marks.map((b) => (
            <li key={b.id}>
              <Link to={`/lire/${b.volume_id}?page=${b.page + 1}`}>
                <span>{b.note || name(b.volume_id)}</span>
                <small>
                  {b.note && `${name(b.volume_id)}, `}page {b.page + 1}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nothing">Pendant la lecture, touche le signet pour garder une page.</p>
      )}
      <h2>Dernières lectures</h2>
      {history.length ? (
        <ul className="lines">
          {history.map((p) => (
            <li key={p.id}>
              <Link to={`/lire/${p.id}`}>
                <span>{name(p.id)}</span>
                <small>
                  {p.finished ? "Terminé" : `Page ${p.page + 1}`} le{" "}
                  {new Date(p.last_read_at!).toLocaleDateString("fr-FR", {
                    day: "numeric",
                    month: "long",
                  })}
                </small>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nothing">Tes lectures apparaîtront ici.</p>
      )}
    </>
  );
}

function Columns({ days }: { days: DayTotal[] }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.pages));
  const best = Math.max(0, ...days.map((d) => d.pages));
  const d = at === null ? null : days[at]!;
  return (
    <figure className="columns">
      <figcaption aria-live="polite">
        {d
          ? `${longDay(d.day)} : ${plural(d.pages, "page")}, ${formatDuration(d.seconds)}`
          : best
            ? `Meilleur jour : ${plural(best, "page")}`
            : "Aucune page lue sur la période"}
      </figcaption>
      <div className="columns-plot" onPointerLeave={() => setAt(null)}>
        {days.map((x, i) => (
          <button
            key={x.day}
            tabIndex={-1}
            aria-hidden="true"
            className={at === i ? "on" : ""}
            onPointerEnter={() => setAt(i)}
            onClick={() => setAt(i)}
          >
            <span style={{ height: x.pages ? `max(3px, ${(x.pages / max) * 100}%)` : 0 }} />
          </button>
        ))}
      </div>
      <div className="columns-axis" aria-hidden="true">
        <span>{shortDay(days[0]!.day)}</span>
        <span>{shortDay(days[15]!.day)}</span>
        <span>Aujourd'hui</span>
      </div>
      <details>
        <summary>Voir en tableau</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Jour</th>
              <th scope="col">Pages</th>
              <th scope="col">Temps</th>
            </tr>
          </thead>
          <tbody>
            {[...days]
              .reverse()
              .filter((x) => x.pages || x.seconds)
              .map((x) => (
                <tr key={x.day}>
                  <th scope="row">{longDay(x.day)}</th>
                  <td>{x.pages}</td>
                  <td>{formatDuration(x.seconds)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
