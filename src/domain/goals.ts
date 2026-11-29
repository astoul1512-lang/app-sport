// Objectifs proposés dans l'onboarding (docs/SPEC-AJUSTEMENTS-1.md §2.1).
// Les libellés français vivent dans src/i18n/fr.ts (fr.objectifs).

export const GOAL_KEYS = ["lose-fat", "gain-muscle", "tone", "fitness", "run-better"] as const;

export type GoalKey = (typeof GOAL_KEYS)[number];
