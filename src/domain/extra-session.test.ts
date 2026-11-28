import { describe, expect, it } from "vitest";
import { isLoadJumpTooHigh, pickFocusZones } from "./extra-session";

describe("pickFocusZones", () => {
  it("choisit les zones les moins travaillées de la semaine", () => {
    const zones = pickFocusZones({
      setsByZone: { epaules: 6, bras: 4, dos: 0, cuisses: 1 },
      workedLast48h: [],
    });
    // dos (0) puis cuisses (1), les zones absentes comptent 0.
    expect(zones).toContain("dos");
    expect(zones).not.toContain("epaules");
  });

  it("évite les zones sollicitées dans les dernières 48 h", () => {
    const zones = pickFocusZones({
      setsByZone: { dos: 0, ventre: 0, cuisses: 5, epaules: 5 },
      workedLast48h: ["dos", "ventre"],
    });
    expect(zones).not.toContain("dos");
    expect(zones).not.toContain("ventre");
  });

  it("si toutes les zones sont exclues par la règle des 48 h, les moins travaillées repassent", () => {
    const all = [
      "epaules",
      "bras",
      "poitrine",
      "dos",
      "ventre",
      "fessiers",
      "cuisses",
      "mollets",
    ] as const;
    const zones = pickFocusZones({
      setsByZone: { dos: 1 },
      workedLast48h: [...all],
    });
    expect(zones.length).toBeGreaterThan(0);
  });

  it("respecte le nombre demandé", () => {
    expect(pickFocusZones({ setsByZone: {}, workedLast48h: [], count: 3 })).toHaveLength(3);
    expect(pickFocusZones({ setsByZone: {}, workedLast48h: [] })).toHaveLength(2);
  });
});

describe("isLoadJumpTooHigh", () => {
  it("alerte au-delà de +30 % par rapport à la semaine précédente", () => {
    expect(isLoadJumpTooHigh(100, 131)).toBe(true);
  });

  it("pas d'alerte à +30 % pile ou en dessous", () => {
    expect(isLoadJumpTooHigh(100, 130)).toBe(false);
    expect(isLoadJumpTooHigh(100, 90)).toBe(false);
  });

  it("pas d'alerte sans semaine de référence (première semaine)", () => {
    expect(isLoadJumpTooHigh(0, 200)).toBe(false);
  });
});
