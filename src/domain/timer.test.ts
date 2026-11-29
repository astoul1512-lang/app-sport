import { describe, expect, it } from "vitest";
import { extendStep, locate, totalSeconds, type TimerStep } from "./timer";

const STEPS: TimerStep[] = [{ seconds: 10 }, { seconds: 30 }, { seconds: 20 }];

describe("totalSeconds", () => {
  it("somme des étapes", () => {
    expect(totalSeconds(STEPS)).toBe(60);
    expect(totalSeconds([])).toBe(0);
  });
});

describe("locate", () => {
  it("au départ : première étape, temps plein", () => {
    expect(locate(STEPS, 0)).toEqual({ index: 0, remaining: 10, done: false });
  });

  it("au milieu d'une étape : temps restant exact (pas de dérive)", () => {
    expect(locate(STEPS, 12.5)).toEqual({ index: 1, remaining: 27.5, done: false });
  });

  it("à la frontière : on passe à l'étape suivante", () => {
    expect(locate(STEPS, 10)).toEqual({ index: 1, remaining: 30, done: false });
    expect(locate(STEPS, 40)).toEqual({ index: 2, remaining: 20, done: false });
  });

  it("après la fin : terminé", () => {
    expect(locate(STEPS, 60)).toEqual({ index: 2, remaining: 0, done: true });
    expect(locate(STEPS, 999)).toEqual({ index: 2, remaining: 0, done: true });
  });

  it("un temps négatif reste au début", () => {
    expect(locate(STEPS, -5)).toEqual({ index: 0, remaining: 10, done: false });
  });
});

describe("extendStep", () => {
  it("ajoute 15 s à l'étape visée sans toucher aux autres", () => {
    const extended = extendStep(STEPS, 1, 15);
    expect(extended.map((s) => s.seconds)).toEqual([10, 45, 20]);
    // L'original n'est pas modifié.
    expect(STEPS[1]?.seconds).toBe(30);
  });

  it("index hors limites : inchangé", () => {
    expect(extendStep(STEPS, 9, 15).map((s) => s.seconds)).toEqual([10, 30, 20]);
  });
});
