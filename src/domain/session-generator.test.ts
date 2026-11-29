import { describe, expect, it } from "vitest";
import { CATALOG, exerciseById } from "./catalog";
import { generateSession, type GeneratedSession, type GeneratorInput } from "./session-generator";

function input(overrides: Partial<GeneratorInput> = {}): GeneratorInput {
  return {
    targetMinutes: 20,
    focus: "full",
    intensity: "normale",
    level: "intermediate",
    apartmentMode: false,
    forbiddenZones48h: [],
    seed: 42,
    ...overrides,
  };
}

function workPatterns(session: GeneratedSession): string[] {
  return session.steps
    .filter((s) => s.kind === "work" && s.exerciseId)
    .map((s) => exerciseById(s.exerciseId as string)?.pattern ?? "?");
}

describe("catalogue", () => {
  it("au moins 10 exercices, tous avec consignes et zones", () => {
    expect(CATALOG.length).toBeGreaterThanOrEqual(10);
    for (const exercise of CATALOG) {
      expect(exercise.cues.length).toBeGreaterThanOrEqual(1);
      expect(exercise.cues.length).toBeLessThanOrEqual(3);
      expect(exercise.zones.length).toBeGreaterThan(0);
      expect(exercise.secondsPerRep).toBeGreaterThan(0);
    }
  });

  it("couvre poussée, tirage, jambes et gainage sans matériel", () => {
    const patterns = new Set(CATALOG.map((e) => e.pattern));
    for (const needed of ["push-h", "pull-h", "squat", "hinge", "core-anti-ext", "cardio"]) {
      expect(patterns).toContain(needed);
    }
  });
});

describe("generateSession : durée", () => {
  it("toutes les durées de 5 à 60 min et les trois intensités : ± 60 s", () => {
    for (let minutes = 5; minutes <= 60; minutes += 5) {
      for (const intensity of ["douce", "normale", "intense"] as const) {
        const session = generateSession(input({ targetMinutes: minutes, intensity }));
        const target = minutes * 60;
        expect(
          Math.abs(session.totalSeconds - target),
          `${minutes} min ${intensity} → ${session.totalSeconds}s`,
        ).toBeLessThanOrEqual(60);
        // La somme des étapes correspond au total annoncé.
        const sum = session.steps.reduce((acc, s) => acc + s.seconds, 0);
        expect(sum).toBe(session.totalSeconds);
      }
    }
  });

  it("le format suit la tranche de durée", () => {
    expect(generateSession(input({ targetMinutes: 7 })).format).toBe("express");
    expect(generateSession(input({ targetMinutes: 15 })).format).toBe("circuit");
    expect(generateSession(input({ targetMinutes: 25 })).format).toBe("supersets");
    expect(generateSession(input({ targetMinutes: 45 })).format).toBe("complete");
  });

  it("commence par une préparation et ne contient que des étapes positives", () => {
    const session = generateSession(input({ targetMinutes: 30 }));
    expect(session.steps[0]?.kind).toBe("prep");
    for (const step of session.steps) {
      expect(step.seconds).toBeGreaterThan(0);
    }
  });
});

describe("generateSession : composition", () => {
  it("toute séance corps entier ≥ 10 min contient poussée, tirage et jambes", () => {
    for (const minutes of [10, 15, 25, 40, 60]) {
      const patterns = workPatterns(generateSession(input({ targetMinutes: minutes })));
      expect(patterns.some((p) => p === "push-h" || p === "push-v")).toBe(true);
      expect(patterns.some((p) => p === "pull-h" || p === "pull-v")).toBe(true);
      expect(patterns.some((p) => p === "squat" || p === "hinge" || p === "lunge")).toBe(true);
    }
  });

  it("aucun superset ne fait travailler deux fois le même muscle principal", () => {
    const session = generateSession(input({ targetMinutes: 25 }));
    for (const pair of session.supersets) {
      const [a, b] = pair;
      const zonesA = exerciseById(a)?.zones ?? [];
      const zonesB = exerciseById(b)?.zones ?? [];
      expect(zonesA.some((z) => zonesB.includes(z))).toBe(false);
    }
  });

  it("mode appartement : aucun exercice à impact élevé", () => {
    for (const minutes of [7, 15, 25, 45]) {
      const session = generateSession(
        input({ targetMinutes: minutes, focus: "hiit", apartmentMode: true }),
      );
      for (const step of session.steps) {
        if (step.kind === "work" && step.exerciseId) {
          expect(exerciseById(step.exerciseId)?.impact).not.toBe("high");
        }
      }
    }
  });

  it("ciblage automatique : les muscles des dernières 48 h sont exclus", () => {
    const session = generateSession(
      input({ focus: "auto", forbiddenZones48h: ["poitrine", "epaules"] }),
    );
    for (const step of session.steps) {
      if (step.kind === "work" && step.exerciseId) {
        const zones = exerciseById(step.exerciseId)?.zones ?? [];
        expect(zones).not.toContain("poitrine");
        expect(zones).not.toContain("epaules");
      }
    }
    expect(session.warning48h).toBe(false);
  });

  it("ciblage forcé sur des muscles des 48 h : accepté mais signalé", () => {
    const session = generateSession(
      input({ focus: "upper", forbiddenZones48h: ["poitrine", "dos", "epaules", "bras"] }),
    );
    expect(session.warning48h).toBe(true);
    // Le ciblage est respecté malgré tout.
    expect(session.steps.some((s) => s.kind === "work")).toBe(true);
  });

  it("le ciblage change les exercices : bas du corps sans pompes", () => {
    const session = generateSession(input({ focus: "lower", targetMinutes: 15 }));
    for (const step of session.steps) {
      if (step.kind === "work" && step.exerciseId) {
        const zones = exerciseById(step.exerciseId)?.zones ?? [];
        expect(zones.some((z) => ["fessiers", "cuisses", "mollets", "ventre"].includes(z))).toBe(
          true,
        );
      }
    }
  });
});

describe("generateSession : intensité", () => {
  it("douce utilise une variante plus facile (ou égale) qu'intense", () => {
    const douce = generateSession(input({ intensity: "douce", targetMinutes: 25 }));
    const intense = generateSession(input({ intensity: "intense", targetMinutes: 25 }));
    const levelOf = (s: GeneratedSession) =>
      Math.max(
        ...s.steps
          .filter((st) => st.kind === "work" && st.exerciseId)
          .map((st) => exerciseById(st.exerciseId as string)?.level ?? 0),
      );
    expect(levelOf(douce)).toBeLessThanOrEqual(levelOf(intense));
  });

  it("douce : pas d'exercice à impact (sauts)", () => {
    const session = generateSession(input({ intensity: "douce", focus: "hiit" }));
    for (const step of session.steps) {
      if (step.kind === "work" && step.exerciseId) {
        expect(exerciseById(step.exerciseId)?.impact).not.toBe("high");
      }
    }
  });

  it("éclairs d'intensité entre 1 et 5, croissants avec l'intensité", () => {
    const douce = generateSession(input({ intensity: "douce" }));
    const intense = generateSession(input({ intensity: "intense" }));
    expect(douce.intensityBolts).toBeGreaterThanOrEqual(1);
    expect(intense.intensityBolts).toBeLessThanOrEqual(5);
    expect(douce.intensityBolts).toBeLessThan(intense.intensityBolts);
  });
});

describe("generateSession : reproductibilité et suivi", () => {
  it("même graine et mêmes entrées : même séance", () => {
    const a = generateSession(input({ seed: 123 }));
    const b = generateSession(input({ seed: 123 }));
    expect(a).toEqual(b);
  });

  it("graines différentes : des séances qui peuvent différer, toujours valides", () => {
    const sessions = [1, 2, 3, 4, 5].map((seed) => generateSession(input({ seed })));
    for (const session of sessions) {
      expect(session.totalSeconds).toBeGreaterThan(0);
    }
  });

  it("compte les séries par zone pour le suivi hebdomadaire", () => {
    const session = generateSession(input({ targetMinutes: 25 }));
    const total = Object.values(session.setsByZone).reduce((a, b) => a + (b ?? 0), 0);
    expect(total).toBeGreaterThan(0);
  });
});
