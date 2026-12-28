import { useEffect, useRef } from "react";
import type { Bookmark, Series, Volume } from "../../domain/types";
import { useThumbs } from "../../lib/pageCache";
import { DEFAULTS, setSettings, useSettings } from "../../lib/settings";
import { patch } from "../../lib/store";
import { Range, Segmented, Toggle } from "../../ui/bits";
import { Dialog } from "../../ui/Dialog";
import { DIRECTIONS } from "../../ui/directions";
import { Icon } from "../../ui/Icon";

export function SettingsPanel(props: {
  series: Series;
  volume: Volume;
  strip: boolean;
  onClose: () => void;
}) {
  const { series, volume, strip } = props;
  const st = useSettings();
  return (
    <Dialog title="Réglages de lecture" onClose={props.onClose}>
      <Segmented
        label="Sens de lecture"
        value={series.direction}
        options={DIRECTIONS}
        onChange={(direction) => void patch("series", series.id, { direction })}
      />
      {series.direction !== "webtoon" && (
        <>
          <Segmented
            label="Pages affichées"
            value={st.layout}
            options={[
              ["auto", "Auto"],
              ["single", "Une"],
              ["double", "Deux"],
              ["scroll", "Défiler"],
            ]}
            onChange={(layout) => setSettings({ layout })}
          />
          <p className="hint">
            Auto : une page à la verticale, défilement vers le bas quand le téléphone est à
            l'horizontale, deux pages sur grand écran.
          </p>
        </>
      )}
      <Toggle
        label="Enchaîner les tomes"
        hint="Le suivant s'ouvre tout seul après la dernière page"
        value={st.chain}
        onChange={(chain) => setSettings({ chain })}
      />
      {strip ? (
        <>
          <Range
            label="Largeur"
            unit=" px"
            min={320}
            max={1400}
            step={20}
            value={st.stripWidth}
            onChange={(stripWidth) => setSettings({ stripWidth })}
          />
          <Range
            label="Espace entre les pages"
            unit=" px"
            min={0}
            max={60}
            step={4}
            value={st.stripGap}
            onChange={(stripGap) => setSettings({ stripGap })}
          />
          <Range
            label="Vitesse du défilement automatique"
            min={20}
            max={300}
            step={10}
            value={st.scrollSpeed}
            onChange={(scrollSpeed) => setSettings({ scrollSpeed })}
          />
        </>
      ) : (
        <>
          <Segmented
            label="Ajuster"
            value={st.fit}
            options={[
              ["page", "Page entière"],
              ["width", "Largeur"],
              ["height", "Hauteur"],
            ]}
            onChange={(fit) => setSettings({ fit })}
          />
          <Toggle
            label="Décaler les doubles pages"
            hint="Quand les deux moitiés d'une planche ne tombent pas ensemble"
            value={volume.shift_spreads}
            onChange={(shift_spreads) => void patch("volumes", volume.id, { shift_spreads })}
          />
          <Toggle
            label="Inverser les zones à toucher"
            value={st.swapTaps}
            onChange={(swapTaps) => setSettings({ swapTaps })}
          />
        </>
      )}
      <Toggle
        label="Rogner les marges"
        value={st.crop}
        onChange={(crop) => setSettings({ crop })}
      />
      <Segmented
        label="Fond"
        value={st.background}
        options={[
          ["noir", "Noir"],
          ["gris", "Gris"],
          ["blanc", "Blanc"],
        ]}
        onChange={(background) => setSettings({ background })}
      />
      <Range
        label="Luminosité"
        unit=" %"
        min={30}
        max={130}
        value={st.brightness}
        onChange={(brightness) => setSettings({ brightness })}
      />
      <Range
        label="Contraste"
        unit=" %"
        min={70}
        max={160}
        value={st.contrast}
        onChange={(contrast) => setSettings({ contrast })}
      />
      <Range
        label="Papier jauni"
        unit=" %"
        min={0}
        max={80}
        value={st.warmth}
        onChange={(warmth) => setSettings({ warmth })}
      />
      <Toggle
        label="Inverser les couleurs"
        value={st.invert}
        onChange={(invert) => setSettings({ invert })}
      />
      <button
        className="btn"
        onClick={() => {
          const { brightness, contrast, warmth, invert } = DEFAULTS;
          setSettings({ brightness, contrast, warmth, invert });
        }}
      >
        Rétablir l'image d'origine
      </button>
    </Dialog>
  );
}

export function ThumbsPanel(props: {
  volume: Volume;
  rtl: boolean;
  page: number;
  marked: Set<number>;
  onPick: (page: number) => void;
  onClose: () => void;
}) {
  const urls = useThumbs(props.volume);
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // Accolades voulues : scrollIntoView renvoie une promesse dans les navigateurs récents.
    void here.current?.scrollIntoView({ block: "center" });
  }, []);
  return (
    <Dialog title="Toutes les pages" onClose={props.onClose}>
      <div className="thumbs" dir={props.rtl ? "rtl" : "ltr"}>
        {Array.from({ length: props.volume.page_count }, (_, i) => (
          <button
            key={i}
            ref={i === props.page ? here : undefined}
            aria-current={i === props.page}
            aria-label={`Page ${i + 1}${props.marked.has(i) ? ", marquée" : ""}`}
            onClick={() => props.onPick(i)}
          >
            <span className="thumb">
              {urls?.[i] && <img src={urls[i]} alt="" loading="lazy" />}
            </span>
            <span dir="ltr">
              {props.marked.has(i) && <Icon name="mark" filled />}
              {i + 1}
            </span>
          </button>
        ))}
      </div>
    </Dialog>
  );
}

export function MarksPanel(props: {
  marks: Bookmark[];
  onPick: (page: number) => void;
  onClose: () => void;
}) {
  return (
    <Dialog title="Marque-pages" onClose={props.onClose}>
      {props.marks.length ? (
        <ul className="marks">
          {props.marks.map((b) => (
            <li key={b.id}>
              <button className="btn" onClick={() => props.onPick(b.page)}>
                Page {b.page + 1}
              </button>
              <input
                aria-label={`Note de la page ${b.page + 1}`}
                placeholder="Ajouter une note"
                defaultValue={b.note}
                onBlur={(e) => {
                  const note = e.target.value.trim();
                  if (note !== b.note) void patch("bookmarks", b.id, { note });
                }}
              />
              <button
                className="icon-btn"
                aria-label={`Retirer le marque-page de la page ${b.page + 1}`}
                onClick={() => void patch("bookmarks", b.id, { deleted: true })}
              >
                <Icon name="trash" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="nothing">
          Aucune page marquée. Touche le signet en haut pour garder celle-ci.
        </p>
      )}
    </Dialog>
  );
}
