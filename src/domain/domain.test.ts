import { describe, expect, it } from "vitest";
import { detectMargins } from "./crop";
import { parseFilename, titleKey } from "./filename";
import { packBlobs, unpackBlobs } from "./pack";
import { planSlices } from "./slices";
import { buildSpreads, layoutSpread, pageBox, spreadIndexOf } from "./spreads";
import { dayKey, lastDays, streak } from "./stats";
import type { PageInfo, Progress, ReadingDay, Volume } from "./types";
import { compareVolumes, countLabel, fractionRead, nextToRead, volumeLabel } from "./volumes";

describe("nom de fichier", () => {
  it.each([
    ["One Piece - Tome 12.pdf", "One Piece", "volume", 12],
    ["one_piece_T012_[Team]_(2004).pdf", "one piece", "volume", 12],
    ["Berserk Vol.03 [FR].cbz", "Berserk", "volume", 3],
    ["Naruto chapitre 700.pdf", "Naruto", "chapter", 700],
    ["Vinland Saga v02 ch 010.5.pdf", "Vinland Saga", "chapter", 10.5],
    ["Dragon Ball 07.pdf", "Dragon Ball", "volume", 7],
    ["Akira.pdf", "Akira", "other", null],
    ["Tome 3 - Monster.pdf", "Monster", "volume", 3],
    ["Scan 1050 One Piece.pdf", "One Piece", "chapter", 1050],
    ["20th Century Boys T01.pdf", "20th Century Boys", "volume", 1],
    ["Death Note (Tome 4).pdf", "Death Note", "volume", 4],
    ["12.pdf", "Sans titre", "volume", 12],
  ])("%s", (file, series, kind, number) => {
    expect(parseFilename(file)).toEqual({ series, kind, number });
  });
  it("rapproche les titres malgré accents et ponctuation", () => {
    expect(titleKey("Pokémon : L'Arène")).toBe(titleKey("pokemon l arene"));
  });
});

const P: PageInfo = [100, 150, 0, 0, 0, 0];
const W: PageInfo = [300, 150, 0, 0, 0, 0];

describe("doubles pages", () => {
  it("laisse la couverture seule puis groupe par deux", () => {
    expect(buildSpreads([P, P, P, P], true)).toEqual([[0], [1, 2], [3]]);
  });
  it("isole les planches larges sans perdre de page", () => {
    expect(buildSpreads([P, P, W, P, P], true)).toEqual([[0], [1], [2], [3, 4]]);
  });
  it("décale quand les planches ne tombent pas en face", () => {
    expect(buildSpreads([P, P, P], true, true)).toEqual([[0, 1], [2]]);
  });
  it("retrouve la vue d'une page", () => {
    expect(spreadIndexOf([[0], [1, 2]], 2)).toBe(1);
  });
  it("ajuste à l'écran et à la largeur", () => {
    const view = { width: 400, height: 300 };
    expect(layoutSpread([pageBox(P, false)], view, "page")).toEqual([{ width: 200, height: 300 }]);
    expect(layoutSpread([pageBox(P, false)], view, "width")).toEqual([{ width: 400, height: 600 }]);
  });
});

describe("marges", () => {
  it("rogne le blanc autour du dessin, pas plus de 12 %", () => {
    const w = 100;
    const h = 100;
    const px = new Uint8ClampedArray(w * h * 4).fill(255);
    for (let y = 5; y < 50; y++)
      for (let x = 10; x < 90; x++) px.set([0, 0, 0, 255], (y * w + x) * 4);
    const [l, t, r, b] = detectMargins(px, w, h);
    expect(l).toBeCloseTo(0.09);
    expect(t).toBeCloseTo(0.04);
    expect(r).toBeCloseTo(0.09);
    expect(b).toBeLessThanOrEqual(0.12);
  });
  it("ne touche pas une page dont le fond est gris", () => {
    expect(detectMargins(new Uint8ClampedArray(400).fill(128), 10, 10)).toEqual([0, 0, 0, 0]);
  });
});

it("range et ressort les vignettes à l'identique", () => {
  const parts = [new Uint8Array([1, 2, 3]), new Uint8Array(), new Uint8Array([9])];
  expect(unpackBlobs(packBlobs(parts)).map((p) => [...p])).toEqual([[1, 2, 3], [], [9]]);
});

describe("statistiques", () => {
  const today = new Date(2026, 2, 1);
  const day = (day: string, pages = 1, id = day): ReadingDay => ({
    id,
    day,
    pages,
    seconds: 60,
    updated_at: "",
  });
  it("additionne les appareils et garde les jours vides", () => {
    const out = lastDays([day("2026-03-01"), day("2026-03-01", 2, "b")], today, 3);
    expect(out.map((d) => d.pages)).toEqual([0, 0, 3]);
    expect(out[0]!.day).toBe("2026-02-27");
  });
  it("compte les jours d'affilée sans pénaliser la journée en cours", () => {
    expect(streak([day("2026-02-28"), day("2026-02-27")], today)).toBe(2);
    expect(streak([day("2026-02-27")], today)).toBe(0);
    expect(streak([], today)).toBe(0);
    expect(dayKey(today)).toBe("2026-03-01");
  });
});

describe("tomes", () => {
  const vol = (id: string, number: number | null, kind: Volume["kind"] = "volume") =>
    ({ id, number, kind, title: "", page_count: 11, created_at: "" }) as Volume;
  const prog = (id: string, page: number, finished = false, at = "1"): Progress => ({
    id,
    page,
    finished,
    times_read: 0,
    last_read_at: at,
    updated_at: "",
  });
  it("trie par numéro, chapitres après les tomes", () => {
    const list = [vol("c", 1, "chapter"), vol("b", 10), vol("a", 2)].sort(compareVolumes);
    expect(list.map((v) => v.id)).toEqual(["a", "b", "c"]);
  });
  it("nomme et mesure l'avancement", () => {
    expect(volumeLabel(vol("a", 10.5, "chapter"))).toBe("Chapitre 10,5");
    expect(fractionRead(vol("a", 1), prog("a", 5))).toBe(0.5);
    expect(fractionRead(vol("a", 1), prog("a", 0, true))).toBe(1);
  });
  it("propose le tome en cours, sinon le premier non lu", () => {
    const vols = [vol("a", 1), vol("b", 2), vol("c", 3)];
    const m = new Map([["a", prog("a", 10, true)]]);
    expect(nextToRead(vols, (id) => m.get(id))?.id).toBe("b");
    m.set("c", prog("c", 3));
    expect(nextToRead(vols, (id) => m.get(id))?.id).toBe("c");
  });
});

describe("images collées", () => {
  const parts = (sizes: [number, number][]) => planSlices(sizes).map((s) => s.parts);
  it("retrouve les pages d'une image géante, arrondis compris", () => {
    const plan = planSlices([
      [840, 1200],
      [837, 19124],
      [1687, 1200],
      [840, 7200],
    ]);
    expect(plan).toHaveLength(1 + 16 + 1 + 6);
    expect(plan[1]).toEqual({ src: 1, part: 0, parts: 16 });
    expect(plan[17]).toEqual({ src: 2, part: 0, parts: 1 });
  });
  it("laisse entières les bandes verticales et les pages un peu hautes", () => {
    expect(
      parts([
        [800, 6000],
        [800, 9500],
      ]),
    ).toEqual([1, 1]);
    expect(
      parts([
        [840, 1200],
        [840, 2050],
      ]),
    ).toEqual([1, 1]);
  });
});

it("compte en tomes ou en chapitres", () => {
  expect(countLabel([{ kind: "chapter" }, { kind: "chapter" }])).toBe("2 chapitres");
  expect(countLabel([{ kind: "volume" }])).toBe("1 tome");
  expect(countLabel([{ kind: "volume" }, { kind: "chapter" }])).toBe("2 tomes et chapitres");
});
