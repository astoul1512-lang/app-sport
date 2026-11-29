import { describe, expect, it } from "vitest";
import { parseAvailability } from "./planning";

describe("parseAvailability", () => {
  it("lit le nouveau format (tableau de jours typés)", () => {
    const raw = [
      { day: 1, type: "strength", minutes: 30 },
      { day: 4, type: "run", minutes: 45 },
    ];
    expect(parseAvailability(raw)).toEqual(raw);
  });

  it("trie les jours dans l'ordre de la semaine", () => {
    const raw = [
      { day: 6, type: "run", minutes: 20 },
      { day: 2, type: "strength", minutes: 30 },
    ];
    expect(parseAvailability(raw).map((s) => s.day)).toEqual([2, 6]);
  });

  it("écarte les entrées invalides (jour hors 1-7, type inconnu, durée nulle)", () => {
    const raw = [
      { day: 0, type: "strength", minutes: 30 },
      { day: 8, type: "run", minutes: 30 },
      { day: 3, type: "yoga", minutes: 30 },
      { day: 4, type: "run", minutes: 0 },
      { day: 5, type: "any", minutes: 30 },
    ];
    expect(parseAvailability(raw)).toEqual([{ day: 5, type: "any", minutes: 30 }]);
  });

  it("garde une seule entrée par jour (la première)", () => {
    const raw = [
      { day: 2, type: "strength", minutes: 30 },
      { day: 2, type: "run", minutes: 45 },
    ];
    expect(parseAvailability(raw)).toEqual([{ day: 2, type: "strength", minutes: 30 }]);
  });

  it("convertit l'ancien format du lot 1 ({ days, duration_min }, jours 0 = lundi)", () => {
    const raw = { days: [0, 3], duration_min: 45 };
    expect(parseAvailability(raw)).toEqual([
      { day: 1, type: "any", minutes: 45 },
      { day: 4, type: "any", minutes: 45 },
    ]);
  });

  it("rend un planning vide pour null, undefined ou un objet inconnu", () => {
    expect(parseAvailability(null)).toEqual([]);
    expect(parseAvailability(undefined)).toEqual([]);
    expect(parseAvailability({ quoi: "?" })).toEqual([]);
    expect(parseAvailability("lundi")).toEqual([]);
  });
});
