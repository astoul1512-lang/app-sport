import { describe, expect, it } from "vitest";
import { resolveDestination } from "./navigation";

describe("resolveDestination", () => {
  it("envoie vers l'accueil non connecté sans session", () => {
    expect(resolveDestination({ hasSession: false, onboardingDone: false })).toBe("auth");
    expect(resolveDestination({ hasSession: false, onboardingDone: true })).toBe("auth");
  });

  it("envoie vers l'onboarding si connecté mais profil incomplet", () => {
    expect(resolveDestination({ hasSession: true, onboardingDone: false })).toBe("onboarding");
  });

  it("envoie vers l'accueil si connecté et profil complet", () => {
    expect(resolveDestination({ hasSession: true, onboardingDone: true })).toBe("home");
  });
});
