import { describe, expect, it } from "vitest";
import { resendRemainingSeconds } from "./resend-countdown";

// Règle du projet : le temps restant se calcule à partir d'horodatages
// (performance.now()), jamais en décrémentant un compteur.
describe("resendRemainingSeconds", () => {
  it("vaut 60 s juste après l'envoi", () => {
    expect(resendRemainingSeconds(1000, 1000)).toBe(60);
  });

  it("décompte en arrondissant à la seconde supérieure", () => {
    expect(resendRemainingSeconds(0, 500)).toBe(60);
    expect(resendRemainingSeconds(0, 1000)).toBe(59);
    expect(resendRemainingSeconds(0, 59_900)).toBe(1);
  });

  it("vaut 0 une fois le délai écoulé (jamais négatif)", () => {
    expect(resendRemainingSeconds(0, 60_000)).toBe(0);
    expect(resendRemainingSeconds(0, 120_000)).toBe(0);
  });

  it("accepte une durée personnalisée", () => {
    expect(resendRemainingSeconds(0, 0, 30)).toBe(30);
    expect(resendRemainingSeconds(0, 30_000, 30)).toBe(0);
  });
});
