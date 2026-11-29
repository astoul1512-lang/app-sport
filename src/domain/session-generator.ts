// Générateur de séance adaptative (docs/SPEC-SEANCE-ADAPTATIVE.md).
// La durée choisie règle le format et le contenu ; l'écart final toléré
// est de ± 60 s. Même graine + mêmes entrées = même séance (§7).

import { CATALOG, exerciseById, type Exercise, type MovementPattern } from "./catalog";
import type { Focus, Zone } from "./extra-session";
import type { Level } from "./level";

export type Intensity = "douce" | "normale" | "intense";

export type GeneratorInput = {
  targetMinutes: number; // 5 à 60
  focus: Focus;
  intensity: Intensity;
  level: Level;
  apartmentMode: boolean; // aucun saut
  forbiddenZones48h: Zone[];
  seed: number;
};

export type StepPhase = "warmup" | "technique" | "main" | "finisher" | "cooldown";

export type SessionStep = {
  kind: "prep" | "work" | "rest" | "transition";
  seconds: number;
  phase: StepPhase;
  exerciseId?: string;
  reps?: number; // mode répétitions uniquement
};

export type GeneratedSession = {
  format: "express" | "circuit" | "supersets" | "complete";
  steps: SessionStep[];
  totalSeconds: number;
  zones: Zone[];
  setsByZone: Partial<Record<Zone, number>>;
  supersets: [string, string][];
  intensityBolts: number; // 1 à 5
  rirTarget: string;
  rirDefault: number;
  warning48h: boolean;
};

// Leviers d'intensité (§4), dans l'ordre de la spec.
const LEVERS: Record<
  Intensity,
  {
    ratio: [number, number]; // effort / repos en intervalles
    rir: string;
    rirDefault: number; // valeur enregistrée si l'utilisateur ne saisit rien
    restPosition: number; // 0 = bas de la fourchette, 1 = haut
    levelDelta: number;
    allowImpact: boolean;
    bolts: number;
  }
> = {
  douce: {
    ratio: [20, 40],
    rir: "3-4",
    rirDefault: 3,
    restPosition: 1,
    levelDelta: -1,
    allowImpact: false,
    bolts: 2,
  },
  normale: {
    ratio: [30, 30],
    rir: "2",
    rirDefault: 2,
    restPosition: 0.5,
    levelDelta: 0,
    allowImpact: true,
    bolts: 3,
  },
  intense: {
    ratio: [40, 20],
    rir: "0-1",
    rirDefault: 1,
    restPosition: 0,
    levelDelta: 0,
    allowImpact: true,
    bolts: 5,
  },
};

const LEVEL_TO_VARIANT: Record<Level, number> = { beginner: 1, intermediate: 2, advanced: 3 };

// Schémas de mouvement à couvrir par ciblage, dans l'ordre de priorité (§5.3).
const FOCUS_PATTERNS: Record<Focus, MovementPattern[]> = {
  auto: ["squat", "push-h", "pull-h", "hinge", "core-anti-ext", "lunge", "push-v", "core-anti-rot"],
  full: ["squat", "push-h", "pull-h", "hinge", "core-anti-ext", "lunge", "push-v", "core-anti-rot"],
  upper: ["push-h", "pull-h", "push-v", "core-anti-rot"],
  lower: ["squat", "hinge", "lunge", "cardio"],
  core: ["core-anti-ext", "core-anti-rot", "hinge"],
  hiit: ["cardio", "squat", "push-h", "lunge"],
};

const TRANSITION_S = 10;

// Générateur pseudo-aléatoire reproductible (mulberry32).
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Context = {
  input: GeneratorInput;
  random: () => number;
  pool: Exercise[];
  variantLevel: number;
  warning48h: boolean;
};

function buildContext(input: GeneratorInput): Context {
  const levers = LEVERS[input.intensity];
  const noImpact = input.apartmentMode || !levers.allowImpact;

  let pool = CATALOG.filter((e) => !(noImpact && e.impact === "high"));

  // Règle des 48 h : en ciblage automatique on exclut ; un ciblage forcé
  // passe outre mais déclenche un avertissement (§7).
  let warning48h = false;
  const touches48h = (e: Exercise) => e.zones.some((z) => input.forbiddenZones48h.includes(z));
  if (input.focus === "auto" || input.focus === "full") {
    const rested = pool.filter((e) => !touches48h(e));
    // On ne vide jamais complètement le catalogue.
    if (rested.some((e) => e.pattern !== "cardio")) pool = rested;
  } else if (pool.some(touches48h)) {
    warning48h = input.forbiddenZones48h.length > 0;
  }

  const variantLevel = Math.min(3, Math.max(1, LEVEL_TO_VARIANT[input.level] + levers.levelDelta));
  return { input, random: rng(input.seed), pool, variantLevel, warning48h };
}

// L'exercice du schéma demandé le plus proche du niveau visé.
function pick(
  ctx: Context,
  pattern: MovementPattern,
  exclude: string[] = [],
): Exercise | undefined {
  const candidates = ctx.pool.filter((e) => e.pattern === pattern && !exclude.includes(e.id));
  if (candidates.length === 0) return undefined;
  const best = Math.min(...candidates.map((e) => Math.abs(e.level - ctx.variantLevel)));
  const closest = candidates.filter((e) => Math.abs(e.level - ctx.variantLevel) === best);
  return closest[Math.floor(ctx.random() * closest.length)];
}

function pickMany(ctx: Context, count: number): Exercise[] {
  const picked: Exercise[] = [];
  for (const pattern of FOCUS_PATTERNS[ctx.input.focus]) {
    if (picked.length >= count) break;
    const exercise = pick(
      ctx,
      pattern,
      picked.map((e) => e.id),
    );
    if (exercise) picked.push(exercise);
  }
  // Si le ciblage n'offre pas assez de schémas, on complète dans le reste du catalogue.
  for (const exercise of ctx.pool) {
    if (picked.length >= count) break;
    if (!picked.some((p) => p.id === exercise.id)) picked.push(exercise);
  }
  return picked;
}

// Secondes d'effort d'une série, selon le choix de dosage (0 = bas, 1 = milieu, 2 = haut).
function workSeconds(exercise: Exercise, dose: number): { seconds: number; reps?: number } {
  const [min, max] = exercise.repRange;
  const value = Math.round(dose === 0 ? min : dose === 1 ? (min + max) / 2 : max);
  if (exercise.mode === "seconds") return { seconds: value };
  return { seconds: Math.round(value * exercise.secondsPerRep), reps: value };
}

// Paires agoniste/antagoniste : jamais deux exercices du même muscle principal.
function buildPairs(exercises: Exercise[], count: number): [Exercise, Exercise][] {
  const remaining = [...exercises];
  const pairs: [Exercise, Exercise][] = [];
  while (pairs.length < count && remaining.length >= 2) {
    const first = remaining.shift();
    if (!first) break;
    const partnerIndex = remaining.findIndex((e) => !e.zones.some((z) => first.zones.includes(z)));
    if (partnerIndex === -1) continue; // pas de partenaire compatible : on écarte
    const partner = remaining.splice(partnerIndex, 1)[0];
    if (partner) pairs.push([first, partner]);
  }
  return pairs;
}

type Structure = {
  steps: SessionStep[];
  restCount: number;
  restRange: [number, number];
  fixedSeconds: number;
  supersets: [string, string][];
};

// Assemble les étapes en remplaçant chaque repos « à régler » par la valeur ajustée.
function finalize(structure: Structure, restSeconds: number): SessionStep[] {
  return structure.steps.map((step) =>
    step.kind === "rest" && step.seconds === 0 ? { ...step, seconds: restSeconds } : step,
  );
}

function tuneRest(
  structure: Structure,
  targetSeconds: number,
): { steps: SessionStep[]; total: number } {
  const [min, max] = structure.restRange;
  const ideal =
    structure.restCount === 0
      ? min
      : (targetSeconds - structure.fixedSeconds) / structure.restCount;
  const rest = Math.round(Math.min(max, Math.max(min, ideal)));
  const steps = finalize(structure, rest);
  return { steps, total: steps.reduce((sum, s) => sum + s.seconds, 0) };
}

const rest0 = (phase: StepPhase): SessionStep => ({ kind: "rest", seconds: 0, phase });

function work(exercise: Exercise, dose: number, phase: StepPhase): SessionStep {
  const w = workSeconds(exercise, dose);
  return {
    kind: "work",
    seconds: w.seconds,
    phase,
    exerciseId: exercise.id,
    ...(w.reps !== undefined && { reps: w.reps }),
  };
}

const transition = (phase: StepPhase): SessionStep => ({
  kind: "transition",
  seconds: TRANSITION_S,
  phase,
});

// Express (5-9 min, et tout ciblage Cardio HIIT) : mise en route puis
// intervalles au ratio d'intensité, 1 ou 2 exercices alternés.
function expressStructures(ctx: Context, targetSeconds: number): Structure[] {
  const [workS, restS] = LEVERS[ctx.input.intensity].ratio;
  const prep = targetSeconds >= 600 ? 120 : 60;
  const exercises = pickMany(ctx, 2);
  if (exercises.length === 0) return [];
  const cycle = workS + restS;
  const cycles = Math.max(4, Math.round((targetSeconds - prep) / cycle));
  const steps: SessionStep[] = [{ kind: "prep", seconds: prep, phase: "warmup" }];
  for (let i = 0; i < cycles; i += 1) {
    const exercise = exercises[i % exercises.length];
    if (!exercise) break;
    steps.push({ kind: "work", seconds: workS, phase: "main", exerciseId: exercise.id });
    steps.push({ kind: "rest", seconds: restS, phase: "main" });
  }
  const fixed = steps.reduce((sum, s) => sum + s.seconds, 0);
  return [{ steps, restCount: 0, restRange: [restS, restS], fixedSeconds: fixed, supersets: [] }];
}

// Circuit dense (10-19 min) et Supersets + finisher (20-34 min).
function supersetStructures(ctx: Context, format: "circuit" | "supersets"): Structure[] {
  const prep = format === "circuit" ? 120 : 240;
  const restRange: [number, number] = format === "circuit" ? [30, 45] : [45, 75];
  const pairCounts = format === "circuit" ? [2, 3] : [3, 2];
  const roundsChoices = format === "circuit" ? [2, 3] : [2, 3];
  const finisherChoices = format === "supersets" ? [0, 240] : [0];

  const exercises = pickMany(ctx, 6);
  const structures: Structure[] = [];
  for (const pairCount of pairCounts) {
    const pairs = buildPairs(exercises, pairCount);
    if (pairs.length === 0) continue;
    for (const rounds of roundsChoices) {
      for (const dose of [0, 1, 2]) {
        for (const finisher of finisherChoices) {
          const steps: SessionStep[] = [{ kind: "prep", seconds: prep, phase: "warmup" }];
          const supersets: [string, string][] = pairs.map(([a, b]) => [a.id, b.id]);
          for (let round = 0; round < rounds; round += 1) {
            for (const [a, b] of pairs) {
              steps.push(work(a, dose, "main"));
              steps.push(transition("main"));
              steps.push(work(b, dose, "main"));
              steps.push(rest0("main"));
            }
          }
          if (finisher > 0) {
            const cardio = pick(ctx, "cardio");
            if (cardio) {
              // Finisher Tabata 8 × 20/10 (McRae 2012).
              for (let i = 0; i < 8; i += 1) {
                steps.push({ kind: "work", seconds: 20, phase: "finisher", exerciseId: cardio.id });
                steps.push({ kind: "rest", seconds: 10, phase: "finisher" });
              }
            }
          }
          const restCount = steps.filter((s) => s.kind === "rest" && s.seconds === 0).length;
          const fixed = steps.reduce((sum, s) => sum + s.seconds, 0);
          structures.push({ steps, restCount, restRange, fixedSeconds: fixed, supersets });
        }
      }
    }
  }
  return structures;
}

// Séance complète (35-60 min) : échauffement, bloc technique, séries
// classiques, retour au calme.
function completeStructures(ctx: Context): Structure[] {
  const structures: Structure[] = [];
  const technique = pick(ctx, "push-v") ?? pick(ctx, "core-anti-ext");
  for (const prep of [360, 480]) {
    for (const techniqueBlocks of [4, 8]) {
      for (const exerciseCount of [5, 6, 7, 8]) {
        for (const sets of [3, 4]) {
          for (const dose of [0, 1, 2]) {
            const exercises = pickMany(ctx, exerciseCount);
            if (exercises.length < Math.min(exerciseCount, 5)) continue;
            const steps: SessionStep[] = [{ kind: "prep", seconds: prep, phase: "warmup" }];
            if (technique) {
              for (let i = 0; i < techniqueBlocks; i += 1) {
                steps.push({
                  kind: "work",
                  seconds: 45,
                  phase: "technique",
                  exerciseId: technique.id,
                });
                steps.push({ kind: "rest", seconds: 30, phase: "technique" });
              }
            }
            exercises.forEach((exercise, index) => {
              for (let set = 0; set < sets; set += 1) {
                steps.push(work(exercise, dose, "main"));
                if (set < sets - 1) steps.push(rest0("main"));
              }
              if (index < exercises.length - 1) steps.push(transition("main"));
            });
            steps.push({ kind: "transition", seconds: 180, phase: "cooldown" });
            const restCount = steps.filter((s) => s.kind === "rest" && s.seconds === 0).length;
            const fixed = steps.reduce((sum, s) => sum + s.seconds, 0);
            structures.push({
              steps,
              restCount,
              restRange: [60, 120],
              fixedSeconds: fixed,
              supersets: [],
            });
          }
        }
      }
    }
  }
  return structures;
}

function formatFor(minutes: number, focus: Focus): GeneratedSession["format"] {
  if (focus === "hiit") return "express";
  if (minutes < 10) return "express";
  if (minutes < 20) return "circuit";
  if (minutes < 35) return "supersets";
  return "complete";
}

export function generateSession(input: GeneratorInput): GeneratedSession {
  const ctx = buildContext(input);
  const targetSeconds = input.targetMinutes * 60;
  const format = formatFor(input.targetMinutes, input.focus);

  const structures =
    format === "express"
      ? expressStructures(ctx, targetSeconds)
      : format === "complete"
        ? completeStructures(ctx)
        : supersetStructures(ctx, format);

  // Chaque structure candidate règle ses repos dans leur fourchette ;
  // on garde celle qui colle le mieux à la durée cible.
  let best: { steps: SessionStep[]; total: number; supersets: [string, string][] } | undefined;
  for (const structure of structures) {
    const tuned = tuneRest(structure, targetSeconds);
    if (!best || Math.abs(tuned.total - targetSeconds) < Math.abs(best.total - targetSeconds)) {
      best = { ...tuned, supersets: structure.supersets };
    }
  }
  if (!best) throw new Error("generateSession : aucun exercice disponible");

  const setsByZone: Partial<Record<Zone, number>> = {};
  for (const step of best.steps) {
    if (step.kind !== "work" || !step.exerciseId || step.phase === "technique") continue;
    const exercise = exerciseById(step.exerciseId);
    if (!exercise) continue;
    for (const zone of exercise.zones) setsByZone[zone] = (setsByZone[zone] ?? 0) + 1;
    // Les séries indirectes comptent pour 0,5 (méthode fractionnaire, Pelland 2024).
    for (const zone of exercise.secondaryZones) setsByZone[zone] = (setsByZone[zone] ?? 0) + 0.5;
  }

  return {
    format,
    steps: best.steps,
    totalSeconds: best.total,
    zones: Object.keys(setsByZone) as Zone[],
    setsByZone,
    supersets: best.supersets,
    intensityBolts: LEVERS[input.intensity].bolts,
    rirTarget: LEVERS[input.intensity].rir,
    rirDefault: LEVERS[input.intensity].rirDefault,
    warning48h: ctx.warning48h,
  };
}
