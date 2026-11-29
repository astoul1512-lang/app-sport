// Écart entre la silhouette d'aujourd'hui et l'objectif (curseurs 0 à 4).
// Le résultat est une structure : les phrases en français restent dans src/i18n/fr.ts.

export type SilhouetteLevels = {
  fat: number; // 0 = très faible … 4 = très élevée
  muscle: number; // 0 = très peu … 4 = très développé
};

export type ChangeTarget = "fat-down" | "fat-up" | "muscle-up" | "muscle-down";

export type BodyChange = {
  target: ChangeTarget;
  strength: "strong" | "light"; // écart ≥ 2 crans → "strong"
};

export type GoalSummary =
  | { kind: "maintain" }
  | { kind: "single"; change: BodyChange }
  | { kind: "double"; main: BodyChange; secondary: BodyChange };

function change(delta: number, axis: "fat" | "muscle"): BodyChange {
  const target: ChangeTarget =
    axis === "fat" ? (delta < 0 ? "fat-down" : "fat-up") : delta < 0 ? "muscle-down" : "muscle-up";
  return { target, strength: Math.abs(delta) >= 2 ? "strong" : "light" };
}

// À écarts égaux, le gras passe en premier : c'est l'attente la plus courante.
export function describeGoalGap(now: SilhouetteLevels, goal: SilhouetteLevels): GoalSummary {
  const fatDelta = goal.fat - now.fat;
  const muscleDelta = goal.muscle - now.muscle;

  if (fatDelta === 0 && muscleDelta === 0) return { kind: "maintain" };
  if (muscleDelta === 0) return { kind: "single", change: change(fatDelta, "fat") };
  if (fatDelta === 0) return { kind: "single", change: change(muscleDelta, "muscle") };

  const fatFirst = Math.abs(fatDelta) >= Math.abs(muscleDelta);
  return {
    kind: "double",
    main: fatFirst ? change(fatDelta, "fat") : change(muscleDelta, "muscle"),
    secondary: fatFirst ? change(muscleDelta, "muscle") : change(fatDelta, "fat"),
  };
}

// Reprise des anciennes vignettes (0 mince … 4 forte) : le gras suit l'échelle,
// le muscle reste moyen faute d'information. Même logique que la migration SQL.
export function levelsFromLegacySilhouette(silhouette: number): SilhouetteLevels {
  const fat = Math.min(4, Math.max(0, Math.round(silhouette)));
  return { fat, muscle: 2 };
}
