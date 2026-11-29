// Catalogue des exercices maison sans matériel du lot 2 (docs/SPEC-SEANCE-ADAPTATIVE.md §6).
// Source de vérité côté app (hors connexion) ; la table `exercises` est
// alimentée avec les mêmes données par migration pour les lots suivants.

import type { Zone } from "./extra-session";

export type MovementPattern =
  | "push-h"
  | "push-v"
  | "pull-h"
  | "pull-v"
  | "squat"
  | "hinge"
  | "lunge"
  | "core-anti-ext"
  | "core-anti-rot"
  | "cardio";

export type Impact = "none" | "low" | "high";

export type Exercise = {
  id: string;
  name: string;
  pattern: MovementPattern;
  mode: "reps" | "seconds";
  zones: Zone[]; // muscles principaux
  secondaryZones: Zone[];
  group: string; // échelle de progression
  level: 1 | 2 | 3;
  impact: Impact;
  silent: boolean;
  unilateral: boolean;
  support: "mur" | "table" | "chaise" | null;
  secondsPerRep: number;
  repRange: [number, number]; // répétitions, ou secondes si mode "seconds"
  cues: string[]; // 3 consignes max
};

export const CATALOG: Exercise[] = [
  {
    id: "pompes-inclinees",
    name: "Pompes inclinées",
    pattern: "push-h",
    mode: "reps",
    zones: ["poitrine"],
    secondaryZones: ["epaules", "bras"],
    group: "pompes",
    level: 1,
    impact: "none",
    silent: true,
    unilateral: false,
    support: "table",
    secondsPerRep: 3,
    repRange: [8, 15],
    cues: [
      "Mains sur la table, corps gainé",
      "Descends la poitrine vers le bord",
      "Pousse sans creuser le dos",
    ],
  },
  {
    id: "pompes",
    name: "Pompes",
    pattern: "push-h",
    mode: "reps",
    zones: ["poitrine"],
    secondaryZones: ["epaules", "bras"],
    group: "pompes",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 3,
    repRange: [8, 20],
    cues: [
      "Corps en planche, mains sous les épaules",
      "Poitrine près du sol",
      "Coudes à 45 degrés",
    ],
  },
  {
    id: "pompes-declinees",
    name: "Pompes déclinées",
    pattern: "push-h",
    mode: "reps",
    zones: ["poitrine"],
    secondaryZones: ["epaules", "bras"],
    group: "pompes",
    level: 3,
    impact: "none",
    silent: true,
    unilateral: false,
    support: "chaise",
    secondsPerRep: 3,
    repRange: [6, 15],
    cues: ["Pieds surélevés sur la chaise", "Corps bien droit", "Contrôle la descente"],
  },
  {
    id: "pompes-piquees",
    name: "Pompes piquées",
    pattern: "push-v",
    mode: "reps",
    zones: ["epaules"],
    secondaryZones: ["bras"],
    group: "pompes-piquees",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 4,
    repRange: [6, 12],
    cues: [
      "Hanches hautes, corps en V inversé",
      "La tête descend vers le sol",
      "Pousse dans l'axe des bras",
    ],
  },
  {
    id: "rowing-table",
    name: "Rowing sous la table",
    pattern: "pull-h",
    mode: "reps",
    zones: ["dos"],
    secondaryZones: ["bras"],
    group: "rowing",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: false,
    support: "table",
    secondsPerRep: 3,
    repRange: [6, 12],
    cues: [
      "Allongé sous une table solide",
      "Tire la poitrine vers le bord",
      "Épaules basses, corps gainé",
    ],
  },
  {
    id: "superman",
    name: "Superman",
    pattern: "pull-h",
    mode: "reps",
    zones: ["dos"],
    secondaryZones: ["fessiers"],
    group: "rowing",
    level: 1,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 3,
    repRange: [10, 15],
    cues: ["À plat ventre, bras devant", "Décolle bras et jambes ensemble", "Regard vers le sol"],
  },
  {
    id: "squats",
    name: "Squats",
    pattern: "squat",
    mode: "reps",
    zones: ["cuisses"],
    secondaryZones: ["fessiers"],
    group: "squats",
    level: 1,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 3,
    repRange: [12, 20],
    cues: ["Pieds largeur d'épaules", "Descends comme pour t'asseoir", "Talons au sol"],
  },
  {
    id: "squats-sautes",
    name: "Squats sautés",
    pattern: "squat",
    mode: "reps",
    zones: ["cuisses"],
    secondaryZones: ["fessiers", "mollets"],
    group: "squats",
    level: 3,
    impact: "high",
    silent: false,
    unilateral: false,
    support: null,
    secondsPerRep: 2.5,
    repRange: [8, 15],
    cues: ["Descends en squat complet", "Saute en poussant fort", "Amortis la réception"],
  },
  {
    id: "fentes",
    name: "Fentes",
    pattern: "lunge",
    mode: "reps",
    zones: ["cuisses"],
    secondaryZones: ["fessiers"],
    group: "fentes",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: true,
    support: null,
    secondsPerRep: 3,
    repRange: [8, 14],
    cues: ["Grand pas vers l'avant", "Genou arrière vers le sol", "Buste droit"],
  },
  {
    id: "pont-fessier",
    name: "Pont fessier",
    pattern: "hinge",
    mode: "reps",
    zones: ["fessiers"],
    secondaryZones: ["cuisses"],
    group: "pont",
    level: 1,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 3,
    repRange: [12, 20],
    cues: [
      "Allongé, pieds près des fesses",
      "Monte le bassin en serrant les fessiers",
      "Une seconde en haut",
    ],
  },
  {
    id: "pont-fessier-une-jambe",
    name: "Pont fessier une jambe",
    pattern: "hinge",
    mode: "reps",
    zones: ["fessiers"],
    secondaryZones: ["cuisses"],
    group: "pont",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: true,
    support: null,
    secondsPerRep: 3,
    repRange: [8, 12],
    cues: ["Une jambe tendue vers le ciel", "Monte le bassin sans tourner", "Redescends lentement"],
  },
  {
    id: "planche-genoux",
    name: "Planche sur genoux",
    pattern: "core-anti-ext",
    mode: "seconds",
    zones: ["ventre"],
    secondaryZones: [],
    group: "planche",
    level: 1,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 1,
    repRange: [20, 45],
    cues: ["Appui sur les avant-bras et genoux", "Dos plat, ventre serré", "Respire calmement"],
  },
  {
    id: "planche",
    name: "Planche",
    pattern: "core-anti-ext",
    mode: "seconds",
    zones: ["ventre"],
    secondaryZones: ["epaules"],
    group: "planche",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 1,
    repRange: [20, 60],
    cues: [
      "Appui avant-bras et pointes de pieds",
      "Corps aligné de la tête aux talons",
      "Ne laisse pas tomber le bassin",
    ],
  },
  {
    id: "gainage-lateral",
    name: "Gainage latéral",
    pattern: "core-anti-rot",
    mode: "seconds",
    zones: ["ventre"],
    secondaryZones: ["epaules"],
    group: "gainage-lateral",
    level: 2,
    impact: "none",
    silent: true,
    unilateral: true,
    support: null,
    secondsPerRep: 1,
    repRange: [15, 45],
    cues: ["Sur le côté, appui avant-bras", "Bassin haut et stable", "Change de côté à mi-temps"],
  },
  {
    id: "jumping-jacks",
    name: "Jumping jacks",
    pattern: "cardio",
    mode: "seconds",
    zones: ["mollets"],
    secondaryZones: ["cuisses", "epaules"],
    group: "cardio-sauts",
    level: 1,
    impact: "high",
    silent: false,
    unilateral: false,
    support: null,
    secondsPerRep: 1,
    repRange: [20, 45],
    cues: ["Saute pieds écartés, bras au ciel", "Reviens pieds joints", "Rythme régulier"],
  },
  {
    id: "mountain-climbers",
    name: "Montées de genoux en planche",
    pattern: "cardio",
    mode: "seconds",
    zones: ["ventre"],
    secondaryZones: ["cuisses", "epaules"],
    group: "cardio-sol",
    level: 2,
    impact: "low",
    silent: true,
    unilateral: false,
    support: null,
    secondsPerRep: 1,
    repRange: [20, 45],
    cues: ["En planche, mains sous les épaules", "Ramène les genoux en alternant", "Dos stable"],
  },
];

const BY_ID = new Map(CATALOG.map((exercise) => [exercise.id, exercise]));

export function exerciseById(id: string): Exercise | undefined {
  return BY_ID.get(id);
}
