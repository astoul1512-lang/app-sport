export type Level = "beginner" | "intermediate" | "advanced";

export type LevelTests = {
  pushupsMax?: number;
  squats1Min?: number;
  plankS?: number;
  runMin?: number;
};

// Paliers par test : [seuil intermédiaire, seuil avancé].
// Choix produit (docs/SPEC-COMPTE.md §2 étape 3) : ordres de grandeur usuels,
// affinés au lot 4 avec le moteur de programme.
const THRESHOLDS: Record<keyof LevelTests, [number, number]> = {
  pushupsMax: [10, 30],
  squats1Min: [20, 40],
  plankS: [30, 90],
  runMin: [10, 30],
};

function band(value: number, [intermediate, advanced]: [number, number]): 0 | 1 | 2 {
  if (value >= advanced) return 2;
  if (value >= intermediate) return 1;
  return 0;
}

// Moyenne des paliers des tests renseignés, arrondie au plus proche
// (0 = débutant, 1 = intermédiaire, 2 = avancé). Aucun test valide : débutant.
export function deriveLevel(tests: LevelTests): Level {
  const bands: number[] = [];
  for (const key of Object.keys(THRESHOLDS) as (keyof LevelTests)[]) {
    const value = tests[key];
    if (value !== undefined && Number.isFinite(value) && value >= 0) {
      bands.push(band(value, THRESHOLDS[key]));
    }
  }
  if (bands.length === 0) return "beginner";
  const mean = bands.reduce((sum, b) => sum + b, 0) / bands.length;
  const rounded = Math.round(mean);
  return (["beginner", "intermediate", "advanced"] as const)[rounded] ?? "beginner";
}
