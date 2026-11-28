import { describe, expect, it } from "vitest";
import { deriveLevel } from "./level";

describe("deriveLevel", () => {
  it("sans aucun test (« je ne sais pas ») : débutant", () => {
    expect(deriveLevel({})).toBe("beginner");
  });

  it("tous les tests faibles : débutant", () => {
    expect(deriveLevel({ pushupsMax: 5, squats1Min: 15, plankS: 20, runMin: 5 })).toBe("beginner");
  });

  it("tous les tests moyens : intermédiaire", () => {
    expect(deriveLevel({ pushupsMax: 15, squats1Min: 30, plankS: 60, runMin: 20 })).toBe(
      "intermediate",
    );
  });

  it("tous les tests forts : avancé", () => {
    expect(deriveLevel({ pushupsMax: 35, squats1Min: 45, plankS: 120, runMin: 40 })).toBe(
      "advanced",
    );
  });

  it("profil mixte fort/faible : intermédiaire", () => {
    expect(deriveLevel({ pushupsMax: 35, squats1Min: 15 })).toBe("intermediate");
  });

  it("un seul test renseigné suffit", () => {
    expect(deriveLevel({ pushupsMax: 15 })).toBe("intermediate");
    expect(deriveLevel({ plankS: 10 })).toBe("beginner");
  });

  it("bornes exactes des paliers", () => {
    expect(deriveLevel({ pushupsMax: 10 })).toBe("intermediate");
    expect(deriveLevel({ pushupsMax: 9 })).toBe("beginner");
    expect(deriveLevel({ pushupsMax: 30 })).toBe("advanced");
    expect(deriveLevel({ squats1Min: 20 })).toBe("intermediate");
    expect(deriveLevel({ squats1Min: 40 })).toBe("advanced");
    expect(deriveLevel({ plankS: 30 })).toBe("intermediate");
    expect(deriveLevel({ plankS: 90 })).toBe("advanced");
    expect(deriveLevel({ runMin: 10 })).toBe("intermediate");
    expect(deriveLevel({ runMin: 30 })).toBe("advanced");
  });

  it("deux tests moyen + fort : arrondi vers le haut (avancé)", () => {
    expect(deriveLevel({ pushupsMax: 15, squats1Min: 45 })).toBe("advanced");
  });

  it("ignore les valeurs négatives ou non numériques", () => {
    expect(deriveLevel({ pushupsMax: -3, plankS: Number.NaN })).toBe("beginner");
  });
});
