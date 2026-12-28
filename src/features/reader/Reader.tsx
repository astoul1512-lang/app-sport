import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { buildSpreads, spreadIndexOf } from "../../domain/spreads";
import type { Series, Volume } from "../../domain/types";
import { volumeLabel } from "../../domain/volumes";
import { preload } from "../../lib/pageCache";
import { setSettings, useSettings } from "../../lib/settings";
import { getState, patch, put, useStore, volumesOf } from "../../lib/store";
import { syncNow, useSync } from "../../lib/sync";
import { holdAwake } from "../../lib/wake";
import { Dialog } from "../../ui/Dialog";
import { Icon } from "../../ui/Icon";
import { Paged } from "./Paged";
import { MarksPanel, SettingsPanel, ThumbsPanel } from "./panels";
import { Strip } from "./Strip";
import { useTracker } from "./useTracker";

export type ViewHandle = {
  step: (delta: 1 | -1) => void;
  /** 0 revient à la taille normale. */
  zoom: (factor: number) => void;
};

function measureScreen(): "portrait" | "landscape" | "phone-landscape" {
  if (innerWidth <= innerHeight) return "portrait";
  return innerHeight < 520 ? "phone-landscape" : "landscape";
}

export function ReaderPage() {
  const { id } = useParams();
  const chained = (useLocation().state as { chained?: boolean } | null)?.chained === true;
  const [params] = useSearchParams();
  const s = useStore();
  const { session } = useSync();
  const [ready, setReady] = useState<string | null>(null);

  // Récupérer la page atteinte sur un autre appareil, sans faire attendre plus d'une seconde.
  useEffect(() => {
    let alive = true;
    const wait = session ? new Promise((r) => setTimeout(r, 1000)) : Promise.resolve();
    void Promise.race([syncNow(), wait]).then(() => alive && setReady(id ?? null));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const volume = s.volumes.get(id ?? "");
  const series = volume && s.series.get(volume.series_id);
  if (!volume || volume.deleted || !series) {
    return (
      <section className="empty">
        <h1>Tome introuvable</h1>
        <Link className="btn primary" to="/">
          Retour à la bibliothèque
        </Link>
      </section>
    );
  }
  // En enchaînant, pas d'attente : la progression vient d'être synchronisée.
  if (ready !== id && !chained) return <div className="reader bg-noir" />;
  const asked = Number(params.get("page"));
  const p = s.progress.get(volume.id);
  const last = volume.page_count - 1;
  const saved = p && !(p.finished && p.page >= last - 1) ? p.page : 0;
  const start = Math.min(last, Math.max(0, asked ? asked - 1 : saved));
  return <Reader key={volume.id} volume={volume} series={series} start={start} chained={chained} />;
}

function Reader(props: { volume: Volume; series: Series; start: number; chained: boolean }) {
  const { volume, series, start } = props;
  const s = useStore();
  const st = useSettings();
  const navigate = useNavigate();
  const root = useRef<HTMLDivElement>(null);
  const view = useRef<ViewHandle>(null);
  const [page, setPage] = useState(start);
  const [menu, setMenu] = useState(false);
  const [panel, setPanel] = useState<"" | "settings" | "thumbs" | "marks" | "keys">("");
  const [ended, setEnded] = useState(false);
  const [auto, setAuto] = useState(false);
  const [screen, setScreen] = useState(measureScreen);
  const [toast, setToast] = useState(props.chained ? volumeLabel(volume) : "");
  const touch = useTracker(page);

  const strip =
    series.direction === "webtoon" ||
    st.layout === "scroll" ||
    (st.layout === "auto" && screen === "phone-landscape");
  const rtl = series.direction === "rtl";
  const double =
    !strip && (st.layout === "double" || (st.layout === "auto" && screen === "landscape"));
  const spreads = useMemo(
    () => buildSpreads(volume.pages, double, volume.shift_spreads),
    [volume.pages, double, volume.shift_spreads],
  );
  const index = spreadIndexOf(spreads, page);
  const last = volume.page_count - 1;
  const visible = strip ? [page] : spreads[index]!;
  const siblings = volumesOf(s, series.id);
  const here = siblings.findIndex((v) => v.id === volume.id);
  const nextVolume = siblings[here + 1];
  const prevVolume = siblings[here - 1];
  const marks = [...s.bookmarks.values()]
    .filter((b) => b.volume_id === volume.id && !b.deleted)
    .sort((a, b) => a.page - b.page);
  const mark = marks.find((b) => visible.includes(b.page));

  /* Progression */
  const counted = useRef(false);
  const save = useCallback(
    (at: number, done: boolean) => {
      const old = getState().progress.get(volume.id);
      const first = done && !counted.current;
      if (first) counted.current = true;
      if (old && old.page === at && !first) return;
      void put("progress", {
        id: volume.id,
        page: at,
        finished: done || (old?.finished ?? false),
        times_read: (old?.times_read ?? 0) + (first ? 1 : 0),
        last_read_at: new Date().toISOString(),
      });
    },
    [volume.id],
  );
  const reachedEnd = visible.includes(last);
  const latest = useRef({ page, reachedEnd });
  useEffect(() => {
    latest.current = { page, reachedEnd };
    const t = setTimeout(() => save(page, reachedEnd), 400);
    return () => clearTimeout(t);
  }, [page, reachedEnd, save]);
  useEffect(() => {
    const flush = () => save(latest.current.page, latest.current.reachedEnd);
    const hide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      flush();
    };
  }, [save]);

  /* Environnement */
  useEffect(() => {
    const f = () => setScreen(measureScreen());
    addEventListener("resize", f);
    return () => removeEventListener("resize", f);
  }, []);
  useEffect(() => (st.keepAwake ? holdAwake() : undefined), [st.keepAwake]);
  useEffect(() => {
    // Les vues voisines sont déjà affichées hors champ ; on prépare celles d'après.
    if (strip) return;
    for (const p of [...(spreads[index + 2] ?? []), ...(spreads[index + 3] ?? [])])
      preload(volume, p);
  }, [index, spreads, strip, volume]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 1600);
    return () => clearTimeout(t);
  }, [toast]);

  /* Actions */
  const goTo = (p: number) => {
    setEnded(false);
    setPage(Math.min(last, Math.max(0, p)));
    touch();
  };
  const onTurn = (delta: 1 | -1) => {
    touch();
    const target = spreads[index + delta];
    if (target) setPage(target[0]!);
    else if (delta > 0) finish();
    else setToast("C'est la première page");
  };
  const open = (v: Volume | undefined, chained = false) =>
    v && void navigate(`/lire/${v.id}`, { replace: true, state: { chained } });
  /** Après la dernière page : le tome suivant, ou l'écran de fin. */
  function finish() {
    if (nextVolume && st.chain) open(nextVolume, true);
    else setEnded(true);
  }
  const step = (delta: 1 | -1) => {
    touch();
    if (!ended) return view.current?.step(delta);
    if (delta < 0) setEnded(false);
    else if (nextVolume) open(nextVolume);
  };
  const toggleMark = () => {
    if (mark) {
      void patch("bookmarks", mark.id, { deleted: true });
      setToast("Marque-page retiré");
    } else {
      void put("bookmarks", {
        id: crypto.randomUUID(),
        volume_id: volume.id,
        page,
        note: "",
        created_at: new Date().toISOString(),
        deleted: false,
      });
      setToast(`Page ${page + 1} marquée`);
    }
  };
  const canFull = document.fullscreenEnabled;
  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void root.current?.requestFullscreen().catch(() => {});
  };
  const leave = () => void navigate(`/serie/${series.id}`);

  const onKey = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target instanceof HTMLElement && e.target.closest("input, textarea, select, dialog"))
      return;
    const actions: Record<string, () => void> = {
      ArrowRight: () => step(rtl ? -1 : 1),
      ArrowLeft: () => step(rtl ? 1 : -1),
      ArrowDown: () => step(1),
      ArrowUp: () => step(-1),
      PageDown: () => step(1),
      PageUp: () => step(-1),
      " ": () => step(e.shiftKey ? -1 : 1),
      Home: () => goTo(0),
      End: () => goTo(last),
      f: fullscreen,
      d: () => setSettings({ layout: double ? "single" : "double" }),
      c: () => setSettings({ crop: !st.crop }),
      b: toggleMark,
      m: () => setPanel("thumbs"),
      r: () => setPanel("settings"),
      h: () => setMenu(!menu),
      a: () => strip && setAuto(!auto),
      "+": () => view.current?.zoom(1.3),
      "=": () => view.current?.zoom(1.3),
      "-": () => view.current?.zoom(1 / 1.3),
      "0": () => view.current?.zoom(0),
      n: () => open(nextVolume),
      p: () => open(prevVolume),
      "?": () => setPanel("keys"),
      Escape: () => (ended ? setEnded(false) : menu ? setMenu(false) : leave()),
    };
    // Un bouton qui a le focus garde la barre d'espace.
    if (e.key === " " && e.target instanceof HTMLElement && e.target.closest("button, a")) return;
    const act = actions[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (!act) return;
    e.preventDefault();
    act();
  };
  const keyRef = useRef(onKey);
  useEffect(() => {
    keyRef.current = onKey;
  });
  useEffect(() => {
    const f = (e: KeyboardEvent) => keyRef.current(e);
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);

  const filter = [
    st.brightness !== 100 && `brightness(${st.brightness}%)`,
    st.contrast !== 100 && `contrast(${st.contrast}%)`,
    st.warmth > 0 && `sepia(${st.warmth}%)`,
    st.invert && "invert(1)",
  ]
    .filter(Boolean)
    .join(" ");
  const where = visible.length > 1 ? `${visible[0]! + 1}-${visible[1]! + 1}` : `${page + 1}`;

  return (
    <div ref={root} className={`reader bg-${st.background}`}>
      <div className="canvas" style={{ filter: filter || undefined }}>
        {strip ? (
          <Strip
            ref={view}
            volume={volume}
            page={page}
            crop={st.crop}
            // À l'horizontale sur un téléphone, la page prend toute la largeur.
            width={screen === "phone-landscape" ? Infinity : st.stripWidth}
            gap={st.stripGap}
            speed={auto && !ended && !panel ? st.scrollSpeed : 0}
            onPage={setPage}
            onEnd={finish}
            chain={st.chain && !!nextVolume}
            footer={
              <>
                <h2>{volumeLabel(volume)} terminé</h2>
                {nextVolume ? (
                  <button className="btn primary" onClick={() => open(nextVolume, true)}>
                    Lire {volumeLabel(nextVolume).toLowerCase()}
                  </button>
                ) : (
                  <button className="btn" onClick={leave}>
                    Retour à la série
                  </button>
                )}
                {nextVolume && st.chain && <p className="hint">ou continue de défiler</p>}
              </>
            }
            onMenu={() => setMenu(!menu)}
            onActivity={touch}
          />
        ) : (
          <Paged
            ref={view}
            volume={volume}
            spreads={spreads}
            index={index}
            rtl={rtl}
            fit={st.fit}
            crop={st.crop}
            animate={st.animate}
            swapTaps={st.swapTaps}
            onTurn={onTurn}
            onMenu={() => setMenu(!menu)}
            onActivity={touch}
          />
        )}
      </div>

      <header className="bar top" inert={!menu}>
        <button className="icon-btn" aria-label="Quitter la lecture" onClick={leave}>
          <Icon name="back" />
        </button>
        <p>
          <strong>{series.title}</strong>
          <span>{volumeLabel(volume)}</span>
        </p>
        <button
          className="icon-btn"
          aria-label="Marquer la page"
          aria-pressed={!!mark}
          onClick={toggleMark}
        >
          <Icon name="mark" filled={!!mark} />
        </button>
        <button
          className="icon-btn"
          aria-label="Réglages de lecture"
          onClick={() => setPanel("settings")}
        >
          <Icon name="gear" />
        </button>
      </header>

      <footer className="bar bottom" inert={!menu}>
        <div className="seek">
          <output>{where}</output>
          <input
            type="range"
            aria-label="Aller à la page"
            aria-valuetext={`Page ${where} sur ${volume.page_count}`}
            dir={rtl ? "rtl" : "ltr"}
            min={0}
            max={last}
            value={page}
            onChange={(e) => goTo(Number(e.target.value))}
          />
          <output>{volume.page_count}</output>
        </div>
        <div className="bar-actions">
          <button
            className="icon-btn"
            aria-label="Toutes les pages"
            onClick={() => setPanel("thumbs")}
          >
            <Icon name="grid" />
          </button>
          <button className="icon-btn" aria-label="Marque-pages" onClick={() => setPanel("marks")}>
            <Icon name="shelf" />
          </button>
          {strip && (
            <button
              className="icon-btn"
              aria-label="Défilement automatique"
              aria-pressed={auto}
              onClick={() => {
                setAuto(!auto);
                setMenu(false);
              }}
            >
              <Icon name={auto ? "pause" : "play"} />
            </button>
          )}
          {canFull && (
            <button className="icon-btn" aria-label="Plein écran" onClick={fullscreen}>
              <Icon name="full" />
            </button>
          )}
          <button className="btn" disabled={!prevVolume} onClick={() => open(prevVolume)}>
            {prevVolume ? volumeLabel(prevVolume) : "Précédent"}
          </button>
          <button className="btn" disabled={!nextVolume} onClick={() => open(nextVolume)}>
            {nextVolume ? volumeLabel(nextVolume) : "Suivant"}
          </button>
        </div>
      </footer>

      {ended && (
        <div className="ending" role="dialog" aria-label="Fin du tome">
          <h2>{volumeLabel(volume)} terminé</h2>
          {nextVolume ? (
            <button className="btn primary" autoFocus onClick={() => open(nextVolume)}>
              Lire {volumeLabel(nextVolume).toLowerCase()}
            </button>
          ) : (
            <p>Tu es à jour dans {series.title}.</p>
          )}
          <div className="actions">
            <button className="btn" onClick={() => goTo(0)}>
              Relire
            </button>
            <button className="btn" onClick={leave}>
              Retour à la série
            </button>
          </div>
        </div>
      )}
      <p className="toast" role="status">
        {toast && <span>{toast}</span>}
      </p>

      {panel === "settings" && (
        <SettingsPanel series={series} volume={volume} strip={strip} onClose={() => setPanel("")} />
      )}
      {panel === "thumbs" && (
        <ThumbsPanel
          volume={volume}
          rtl={rtl}
          page={page}
          marked={new Set(marks.map((b) => b.page))}
          onPick={(p) => {
            goTo(p);
            setPanel("");
            setMenu(false);
          }}
          onClose={() => setPanel("")}
        />
      )}
      {panel === "marks" && (
        <MarksPanel
          marks={marks}
          onPick={(p) => {
            goTo(p);
            setPanel("");
            setMenu(false);
          }}
          onClose={() => setPanel("")}
        />
      )}
      {panel === "keys" && <Keys onClose={() => setPanel("")} />}
    </div>
  );
}

const KEYS: [string, string][] = [
  ["Flèches", "Tourner la page, dans le sens de lecture"],
  ["Espace", "Avancer"],
  ["Début, Fin", "Première, dernière page"],
  ["D", "Page simple ou double"],
  ["C", "Rogner les marges"],
  ["+, -, 0", "Zoom"],
  ["B", "Marquer la page"],
  ["M", "Toutes les pages"],
  ["R", "Réglages de lecture"],
  ["N, P", "Tome suivant, précédent"],
  ["A", "Défilement automatique"],
  ["F", "Plein écran"],
  ["H", "Afficher les commandes"],
  ["Échap", "Quitter"],
];
function Keys({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Raccourcis clavier" onClose={onClose}>
      <dl className="keys">
        {KEYS.map(([k, what]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{what}</dd>
          </div>
        ))}
      </dl>
    </Dialog>
  );
}
