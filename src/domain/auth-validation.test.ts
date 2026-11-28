import { describe, expect, it } from "vitest";
import {
  isValidEmail,
  validatePassword,
  validateProfileBasics,
  type ProfileBasics,
} from "./auth-validation";

describe("isValidEmail", () => {
  it("accepte une adresse simple", () => {
    expect(isValidEmail("adrien@example.com")).toBe(true);
  });

  it("accepte une adresse avec sous-domaine et signe plus", () => {
    expect(isValidEmail("a.b+tag@mail.exemple.fr")).toBe(true);
  });

  it.each(["", "sans-arobase", "a@b", "a @b.fr", "a@b.", "@exemple.fr", "a@.fr"])(
    "refuse « %s »",
    (email) => {
      expect(isValidEmail(email)).toBe(false);
    },
  );

  it("ignore les espaces autour", () => {
    expect(isValidEmail("  adrien@example.com  ")).toBe(true);
  });
});

describe("validatePassword", () => {
  it("accepte 8 caractères avec lettres et chiffres", () => {
    expect(validatePassword("abcdefg1")).toEqual({ valid: true, errors: [] });
  });

  it("refuse moins de 8 caractères", () => {
    expect(validatePassword("abc1")).toEqual({
      valid: false,
      errors: ["too-short"],
    });
  });

  it("refuse sans chiffre", () => {
    expect(validatePassword("abcdefgh")).toEqual({
      valid: false,
      errors: ["needs-digit"],
    });
  });

  it("refuse sans lettre", () => {
    expect(validatePassword("12345678")).toEqual({
      valid: false,
      errors: ["needs-letter"],
    });
  });

  it("cumule les erreurs", () => {
    expect(validatePassword("")).toEqual({
      valid: false,
      errors: ["too-short", "needs-letter", "needs-digit"],
    });
  });

  it("accepte les lettres accentuées comme lettres", () => {
    expect(validatePassword("éléphant7")).toEqual({ valid: true, errors: [] });
  });
});

describe("validateProfileBasics", () => {
  const valid: ProfileBasics = {
    displayName: "Adrien",
    sex: "male",
    birthYear: 1990,
    heightCm: 180,
    weightKg: 75,
    waistCm: 85,
  };

  it("accepte un profil complet et cohérent", () => {
    expect(validateProfileBasics(valid)).toEqual({ valid: true, errors: [] });
  });

  it("refuse un prénom vide ou blanc", () => {
    expect(validateProfileBasics({ ...valid, displayName: "   " })).toEqual({
      valid: false,
      errors: ["display-name-required"],
    });
  });

  it("refuse une année de naissance hors bornes (mêmes bornes que la base : 1920-2020)", () => {
    expect(validateProfileBasics({ ...valid, birthYear: 1900 }).errors).toContain(
      "birth-year-range",
    );
    expect(validateProfileBasics({ ...valid, birthYear: 2021 }).errors).toContain(
      "birth-year-range",
    );
  });

  it("refuse une taille hors bornes (100-250 cm)", () => {
    expect(validateProfileBasics({ ...valid, heightCm: 99 }).errors).toContain("height-range");
    expect(validateProfileBasics({ ...valid, heightCm: 251 }).errors).toContain("height-range");
  });

  it("refuse un poids hors bornes (30-300 kg)", () => {
    expect(validateProfileBasics({ ...valid, weightKg: 20 }).errors).toContain("weight-range");
    expect(validateProfileBasics({ ...valid, weightKg: 400 }).errors).toContain("weight-range");
  });

  it("refuse un tour de taille hors bornes (40-200 cm)", () => {
    expect(validateProfileBasics({ ...valid, waistCm: 30 }).errors).toContain("waist-range");
    expect(validateProfileBasics({ ...valid, waistCm: 250 }).errors).toContain("waist-range");
  });

  it("refuse une valeur non numérique (NaN)", () => {
    expect(validateProfileBasics({ ...valid, heightCm: Number.NaN }).errors).toContain(
      "height-range",
    );
  });
});
