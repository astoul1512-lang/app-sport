import { describe, expect, it } from "vitest";
import { dateForDay, isoDate, mondayOf, weekdayNumber } from "./dates";

describe("dates de la semaine", () => {
  it("isoDate rend la date locale au format AAAA-MM-JJ", () => {
    expect(isoDate(new Date(2026, 10, 29))).toBe("2026-11-29");
    expect(isoDate(new Date(2026, 0, 5))).toBe("2026-01-05");
  });

  it("weekdayNumber : lundi = 1, dimanche = 7", () => {
    expect(weekdayNumber(new Date(2026, 10, 30))).toBe(1); // lundi 30 nov 2026
    expect(weekdayNumber(new Date(2026, 10, 29))).toBe(7); // dimanche 29 nov 2026
  });

  it("mondayOf rend le lundi de la semaine de la date", () => {
    expect(mondayOf(new Date(2026, 10, 29))).toBe("2026-11-23"); // dimanche → lundi précédent
    expect(mondayOf(new Date(2026, 10, 30))).toBe("2026-11-30"); // lundi → lui-même
    expect(mondayOf(new Date(2026, 11, 2))).toBe("2026-11-30"); // mercredi
  });

  it("dateForDay place un jour (1-7) dans la semaine du lundi donné", () => {
    expect(dateForDay("2026-11-23", 1)).toBe("2026-11-23");
    expect(dateForDay("2026-11-23", 7)).toBe("2026-11-29");
  });
});
