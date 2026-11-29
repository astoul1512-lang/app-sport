// Carte du corps tactile (docs/SPEC-AJUSTEMENTS-1.md §2.3) : on touche les zones
// directement sur la silhouette, face et dos, 1 à 3 zones.

import type { KeyboardEvent } from "react";
import type { Zone } from "../domain/extra-session";
import { fr } from "../i18n/fr";
import { SilhouetteShape } from "./BodySilhouette";

type Sex = "male" | "female";
type View = "front" | "back";

// Formes touchables par zone : des ellipses généreuses posées sur la silhouette.
// Une zone = un seul interrupteur, même quand elle couvre les deux côtés du corps.
const ZONE_SHAPES: Record<
  View,
  Partial<Record<Zone, { cx: number; cy: number; rx: number; ry: number }[]>>
> = {
  front: {
    epaules: [
      { cx: 36, cy: 48, rx: 13, ry: 11 },
      { cx: 84, cy: 48, rx: 13, ry: 11 },
    ],
    bras: [
      { cx: 27, cy: 88, rx: 10, ry: 32 },
      { cx: 93, cy: 88, rx: 10, ry: 32 },
    ],
    poitrine: [{ cx: 60, cy: 62, rx: 20, ry: 12 }],
    ventre: [{ cx: 60, cy: 93, rx: 18, ry: 18 }],
    cuisses: [
      { cx: 48, cy: 146, rx: 11, ry: 28 },
      { cx: 72, cy: 146, rx: 11, ry: 28 },
    ],
  },
  back: {
    dos: [{ cx: 60, cy: 68, rx: 21, ry: 24 }],
    fessiers: [{ cx: 60, cy: 116, rx: 19, ry: 14 }],
    mollets: [
      { cx: 51, cy: 190, rx: 9, ry: 24 },
      { cx: 69, cy: 190, rx: 9, ry: 24 },
    ],
  },
};

function ZoneToggle({
  zone,
  view,
  checked,
  disabled,
  readOnly,
  onToggle,
}: {
  zone: Zone;
  view: View;
  checked: boolean;
  disabled: boolean;
  readOnly?: boolean | undefined;
  onToggle: () => void;
}) {
  const shapes = ZONE_SHAPES[view][zone];
  if (!shapes) return null;

  // Affichage seul (aperçu de séance) : les zones allumées, sans interaction.
  if (readOnly) {
    if (!checked) return null;
    return (
      <g className="carte-corps__zone carte-corps__zone--active" aria-hidden="true">
        {shapes.map((s, index) => (
          <ellipse key={index} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} />
        ))}
      </g>
    );
  }

  function onKeyDown(event: KeyboardEvent<SVGGElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!disabled) onToggle();
    }
  }

  return (
    <g
      className={`carte-corps__zone${checked ? " carte-corps__zone--active" : ""}`}
      role="checkbox"
      aria-checked={checked}
      aria-disabled={disabled || undefined}
      aria-label={fr.onboarding.etape2.zonesListe[zone]}
      tabIndex={0}
      onClick={() => {
        if (!disabled) onToggle();
      }}
      onKeyDown={onKeyDown}
    >
      {shapes.map((s, index) => (
        // La zone de toucher invisible garantit ≥ 44 px rendus (figure de
        // 170 px de large → 16 unités de viewBox ≈ 45 px de diamètre).
        <ellipse
          key={`hit-${index}`}
          className="carte-corps__toucher"
          cx={s.cx}
          cy={s.cy}
          rx={Math.max(s.rx, 16)}
          ry={Math.max(s.ry, 16)}
        />
      ))}
      {shapes.map((s, index) => (
        <ellipse key={index} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} />
      ))}
    </g>
  );
}

function Figure({
  view,
  sex,
  selected,
  maxReached,
  readOnly,
  onToggle,
}: {
  view: View;
  sex: Sex;
  selected: Zone[];
  maxReached: boolean;
  readOnly?: boolean | undefined;
  onToggle: (zone: Zone) => void;
}) {
  const zones = Object.keys(ZONE_SHAPES[view]) as Zone[];
  const label = view === "front" ? fr.carteCorps.face : fr.carteCorps.dos;
  return (
    <figure className="carte-corps__figure">
      <svg viewBox="0 0 120 240" role="group" aria-label={label}>
        <SilhouetteShape sex={sex} fat={2} muscle={2} />
        {zones.map((zone) => {
          const checked = selected.includes(zone);
          return (
            <ZoneToggle
              key={zone}
              zone={zone}
              view={view}
              checked={checked}
              disabled={!checked && maxReached}
              readOnly={readOnly}
              onToggle={() => onToggle(zone)}
            />
          );
        })}
      </svg>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function BodyMap({
  sex,
  selected,
  maxReached,
  readOnly,
  onToggle,
}: {
  sex: Sex;
  selected: Zone[];
  maxReached: boolean;
  readOnly?: boolean | undefined;
  onToggle?: (zone: Zone) => void;
}) {
  const toggle = onToggle ?? (() => undefined);
  return (
    <div className="carte-corps">
      <Figure
        view="front"
        sex={sex}
        selected={selected}
        maxReached={maxReached}
        readOnly={readOnly}
        onToggle={toggle}
      />
      <Figure
        view="back"
        sex={sex}
        selected={selected}
        maxReached={maxReached}
        readOnly={readOnly}
        onToggle={toggle}
      />
    </div>
  );
}
