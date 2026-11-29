import { describe, expect, it } from "vitest";
import type { DaySlot } from "./planning";
import { buildWeek, computeGauges, nextSession } from "./week";

const PLAN: DaySlot[] = [
  { day: 1, type: "strength", minutes: 30 },
  { day: 3, type: "run", minutes: 30 },
  { day: 5, type: "any", minutes: 45 },
];

describe("buildWeek", () => {
  it("rend toujours 7 jours, lundi en premier", () => {
    const week = buildWeek(PLAN, [], 1);
    expect(week).toHaveLength(7);
    expect(week.map((d) => d.day)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("marque les jours prévus, faits, manqués et de repos", () => {
    // Jeudi (4) : lundi fait, mercredi manqué, vendredi à venir.
    const week = buildWeek(PLAN, [1], 4);
    expect(week[0]).toMatchObject({ day: 1, status: "done" });
    expect(week[1]).toMatchObject({ day: 2, status: "rest" });
    expect(week[2]).toMatchObject({ day: 3, status: "missed" });
    expect(week[4]).toMatchObject({ day: 5, status: "planned" });
  });

  it("une séance faite un jour non prévu compte comme faite", () => {
    const week = buildWeek(PLAN, [2], 2);
    expect(week[1]).toMatchObject({ day: 2, status: "done" });
  });

  it("le jour prévu d'aujourd'hui reste « planned » tant qu'il n'est pas fait", () => {
    const week = buildWeek(PLAN, [], 3);
    expect(week[2]).toMatchObject({ day: 3, status: "planned", isToday: true });
  });

  it("signale aujourd'hui", () => {
    const week = buildWeek(PLAN, [], 5);
    expect(week.filter((d) => d.isToday).map((d) => d.day)).toEqual([5]);
  });
});

describe("nextSession", () => {
  it("la séance du jour si elle est prévue et pas faite", () => {
    expect(nextSession(PLAN, [], 3)).toEqual({
      slot: { day: 3, type: "run", minutes: 30 },
      isToday: true,
    });
  });

  it("sinon la prochaine séance de la semaine", () => {
    expect(nextSession(PLAN, [3], 3)).toEqual({
      slot: { day: 5, type: "any", minutes: 45 },
      isToday: false,
    });
  });

  it("plus rien cette semaine : undefined", () => {
    expect(nextSession(PLAN, [5], 6)).toBeUndefined();
  });

  it("aucun planning : undefined", () => {
    expect(nextSession([], [], 1)).toBeUndefined();
  });
});

describe("computeGauges", () => {
  it("à zéro sans aucune séance", () => {
    expect(computeGauges([])).toEqual({ strengthSessions: 0, cardioMinutes: 0 });
  });

  it("compte les séances renfo et les minutes de cardio", () => {
    const gauges = computeGauges([
      { kind: "strength", minutes: 30 },
      { kind: "run", minutes: 25 },
      { kind: "activity", minutes: 60 },
    ]);
    expect(gauges).toEqual({ strengthSessions: 1, cardioMinutes: 85 });
  });

  it("deux renfos le même jour comptent pour deux séances", () => {
    const gauges = computeGauges([
      { kind: "strength", minutes: 20 },
      { kind: "strength", minutes: 20 },
    ]);
    expect(gauges.strengthSessions).toBe(2);
  });

  it("ignore les minutes négatives ou non finies", () => {
    const gauges = computeGauges([
      { kind: "run", minutes: -10 },
      { kind: "activity", minutes: Number.NaN },
    ]);
    expect(gauges.cardioMinutes).toBe(0);
  });
});
