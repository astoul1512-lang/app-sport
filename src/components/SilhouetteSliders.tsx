// Les deux curseurs (masse grasse, muscle) avec la silhouette qui change
// en direct (docs/SPEC-AJUSTEMENTS-1.md §2.2).

import { useId } from "react";
import type { SilhouetteLevels } from "../domain/silhouette";
import { fr } from "../i18n/fr";
import { BodySilhouette } from "./BodySilhouette";

function LevelSlider({
  label,
  levels,
  value,
  onChange,
}: {
  label: string;
  levels: readonly string[];
  value: number;
  onChange: (value: number) => void;
}) {
  const id = useId();
  return (
    <div className="champ">
      <div className="curseur__entete">
        <label className="champ__label" htmlFor={id}>
          {label}
        </label>
        <span className="curseur__valeur">{levels[value]}</span>
      </div>
      <input
        id={id}
        className="curseur"
        type="range"
        min={0}
        max={4}
        step={1}
        value={value}
        aria-valuetext={levels[value]}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  );
}

export function SilhouetteSliders({
  sex,
  value,
  onChange,
}: {
  sex: "male" | "female";
  value: SilhouetteLevels;
  onChange: (value: SilhouetteLevels) => void;
}) {
  return (
    <div className="curseurs">
      <div className="curseurs__silhouette">
        <BodySilhouette
          sex={sex}
          fat={value.fat}
          muscle={value.muscle}
          width={130}
          label={fr.silhouette.apercu}
        />
      </div>
      <LevelSlider
        label={fr.silhouette.masseGrasse}
        levels={fr.silhouette.grasNiveaux}
        value={value.fat}
        onChange={(fat) => onChange({ ...value, fat })}
      />
      <LevelSlider
        label={fr.silhouette.muscle}
        levels={fr.silhouette.muscleNiveaux}
        value={value.muscle}
        onChange={(muscle) => onChange({ ...value, muscle })}
      />
    </div>
  );
}
