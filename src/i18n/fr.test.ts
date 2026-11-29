import { describe, expect, it } from "vitest";
import { describeGoalGap } from "../domain/silhouette";
import { fr } from "./fr";

describe("fr.silhouette.resume", () => {
  it("l'exemple de la spec : surtout perdre du gras et prendre un peu de muscle", () => {
    const summary = describeGoalGap({ fat: 3, muscle: 1 }, { fat: 1, muscle: 2 });
    expect(fr.silhouette.resume(summary)).toBe(
      "Tu veux surtout perdre du gras et prendre un peu de muscle.",
    );
  });

  it("aucun écart : entretien", () => {
    const summary = describeGoalGap({ fat: 2, muscle: 2 }, { fat: 2, muscle: 2 });
    expect(fr.silhouette.resume(summary)).toBe(
      "Tu veux garder ta silhouette actuelle et entretenir ta forme.",
    );
  });

  it("un seul écart léger", () => {
    const summary = describeGoalGap({ fat: 2, muscle: 2 }, { fat: 2, muscle: 3 });
    expect(fr.silhouette.resume(summary)).toBe("Tu veux prendre un peu de muscle.");
  });
});

describe("fr.silhouette.programme", () => {
  it("l'exemple de la spec : 3 séances maison et 2 sorties course", () => {
    expect(fr.silhouette.programme(3, 2, 0)).toBe(
      "Ton programme : 3 séances maison et 2 sorties course par semaine.",
    );
  });

  it("singulier et « au choix »", () => {
    expect(fr.silhouette.programme(1, 0, 1)).toBe(
      "Ton programme : 1 séance maison et 1 séance au choix par semaine.",
    );
  });

  it("aucun jour planifié : pas de phrase", () => {
    expect(fr.silhouette.programme(0, 0, 0)).toBeUndefined();
  });
});
