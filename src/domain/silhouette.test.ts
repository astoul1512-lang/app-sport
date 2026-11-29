import { describe, expect, it } from "vitest";
import { describeGoalGap, levelsFromLegacySilhouette } from "./silhouette";

describe("describeGoalGap", () => {
  it("aucun écart : maintien", () => {
    expect(describeGoalGap({ fat: 2, muscle: 2 }, { fat: 2, muscle: 2 })).toEqual({
      kind: "maintain",
    });
  });

  it("perdre du gras seulement", () => {
    expect(describeGoalGap({ fat: 3, muscle: 2 }, { fat: 2, muscle: 2 })).toEqual({
      kind: "single",
      change: { target: "fat-down", strength: "light" },
    });
  });

  it("perdre beaucoup de gras (écart de 2 ou plus)", () => {
    expect(describeGoalGap({ fat: 4, muscle: 2 }, { fat: 1, muscle: 2 })).toEqual({
      kind: "single",
      change: { target: "fat-down", strength: "strong" },
    });
  });

  it("prendre du muscle seulement", () => {
    expect(describeGoalGap({ fat: 1, muscle: 1 }, { fat: 1, muscle: 3 })).toEqual({
      kind: "single",
      change: { target: "muscle-up", strength: "strong" },
    });
  });

  it("l'exemple de la spec : surtout perdre du gras, un peu de muscle", () => {
    expect(describeGoalGap({ fat: 3, muscle: 1 }, { fat: 1, muscle: 2 })).toEqual({
      kind: "double",
      main: { target: "fat-down", strength: "strong" },
      secondary: { target: "muscle-up", strength: "light" },
    });
  });

  it("écarts égaux : le gras passe en premier", () => {
    expect(describeGoalGap({ fat: 3, muscle: 1 }, { fat: 2, muscle: 2 })).toEqual({
      kind: "double",
      main: { target: "fat-down", strength: "light" },
      secondary: { target: "muscle-up", strength: "light" },
    });
  });

  it("le muscle domine quand son écart est plus grand", () => {
    expect(describeGoalGap({ fat: 2, muscle: 0 }, { fat: 1, muscle: 3 })).toEqual({
      kind: "double",
      main: { target: "muscle-up", strength: "strong" },
      secondary: { target: "fat-down", strength: "light" },
    });
  });

  it("sens inhabituels gérés : reprendre du gras, réduire le volume", () => {
    expect(describeGoalGap({ fat: 0, muscle: 4 }, { fat: 1, muscle: 3 })).toEqual({
      kind: "double",
      main: { target: "fat-up", strength: "light" },
      secondary: { target: "muscle-down", strength: "light" },
    });
  });
});

describe("levelsFromLegacySilhouette", () => {
  it("convertit les 5 anciennes vignettes en niveaux gras/muscle", () => {
    // Ancienne échelle : 0 mince … 4 forte. Le gras suit l'échelle,
    // le muscle reste moyen (aucune info dans l'ancien choix).
    expect(levelsFromLegacySilhouette(0)).toEqual({ fat: 0, muscle: 2 });
    expect(levelsFromLegacySilhouette(2)).toEqual({ fat: 2, muscle: 2 });
    expect(levelsFromLegacySilhouette(4)).toEqual({ fat: 4, muscle: 2 });
  });

  it("borne les valeurs hors échelle", () => {
    expect(levelsFromLegacySilhouette(9)).toEqual({ fat: 4, muscle: 2 });
    expect(levelsFromLegacySilhouette(-1)).toEqual({ fat: 0, muscle: 2 });
  });
});
