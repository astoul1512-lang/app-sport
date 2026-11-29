// Objectif principal (et second facultatif) en cartes avec une ligne
// d'explication (docs/SPEC-AJUSTEMENTS-1.md §2.1).

import { GOAL_KEYS, type GoalKey } from "../domain/goals";
import { fr } from "../i18n/fr";

export type { GoalKey };

export function GoalCards({
  main,
  secondary,
  onChange,
}: {
  main?: GoalKey | undefined;
  secondary?: GoalKey | undefined;
  onChange: (main?: GoalKey, secondary?: GoalKey) => void;
}) {
  function toggle(goal: GoalKey) {
    if (goal === main) {
      // Retirer le principal : le secondaire prend sa place.
      onChange(secondary, undefined);
    } else if (goal === secondary) {
      onChange(main, undefined);
    } else if (main === undefined) {
      onChange(goal, secondary);
    } else {
      // Un principal existe déjà : le nouveau choix devient (ou remplace) le secondaire.
      onChange(main, goal);
    }
  }

  return (
    <div className="cartes-objectif">
      {GOAL_KEYS.map((goal) => {
        const role = goal === main ? "main" : goal === secondary ? "secondary" : undefined;
        return (
          <button
            key={goal}
            type="button"
            className={`carte-objectif${role ? " carte-objectif--active" : ""}`}
            aria-pressed={role !== undefined}
            onClick={() => toggle(goal)}
          >
            <span className="carte-objectif__titre">
              {fr.objectifs[goal].titre}
              {role && (
                <span className="carte-objectif__badge">
                  {role === "main" ? fr.objectifEtape.principal : fr.objectifEtape.secondaire}
                </span>
              )}
            </span>
            <span className="carte-objectif__detail">{fr.objectifs[goal].detail}</span>
          </button>
        );
      })}
    </div>
  );
}
