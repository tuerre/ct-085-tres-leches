import { describe, expect, it } from "vitest";
import { byUnit, summarize, toCsv, type ValidationSample } from "@/lib/validation";
import type { Verdict } from "@/lib/audio/classify";

function s(n: number, truth: "firme" | "hueca", verdict: Verdict, firmOnly: Verdict = verdict): ValidationSample {
  return {
    n,
    truth,
    verdict,
    verdictFirmOnly: firmOnly,
    distFirm: 1,
    dominantHz: 2000,
    centroidHz: 3000,
    decayMs: 20,
    lowBandRatio: 0.1,
    peak: 0.5,
    snrDb: 40,
    time: "2026-12-05T12:00:00.000Z",
  };
}

describe("resumen de validación", () => {
  it("cuenta aciertos, errores y dudosos por separado", () => {
    const r = summarize([
      s(1, "firme", "similar"),
      s(2, "firme", "distinto"),
      s(3, "hueca", "distinto"),
      s(4, "hueca", "similar"),
      s(5, "hueca", "dudoso"),
    ]);
    expect(r.matrix.firme).toEqual({ similar: 1, dudoso: 0, distinto: 1 });
    expect(r.matrix.hueca).toEqual({ similar: 1, dudoso: 1, distinto: 1 });
    expect(r.accuracyDecided).toBeCloseTo(2 / 4);
    expect(r.accuracyAll).toBeCloseTo(2 / 5);
    expect(r.dudosoRate).toBeCloseTo(1 / 5);
    expect(r.missedHollow).toBe(1);
    expect(r.falseAlarms).toBe(1);
    expect(r.goalReached).toBe(false);
  });

  it("sin datos no inventa cifras", () => {
    const r = summarize([]);
    expect(r.accuracyAll).toBeNull();
    expect(r.accuracyDecided).toBeNull();
  });

  it("meta: 20 y 20 con al menos 80 % de aciertos", () => {
    const list: ValidationSample[] = [];
    for (let i = 0; i < 20; i++) list.push(s(i, "firme", i < 17 ? "similar" : "dudoso"));
    for (let i = 0; i < 20; i++) list.push(s(20 + i, "hueca", i < 17 ? "distinto" : "similar"));
    expect(summarize(list).goalReached).toBe(true); // 34/40 = 85 %
    expect(summarize(list, (x) => x.verdictFirmOnly).accuracyAll).toBeCloseTo(0.85);
  });

  it("exporta CSV con encabezado", () => {
    const csv = toCsv([s(1, "firme", "similar")]);
    const [head, row] = csv.split("\n");
    expect(head.startsWith("n,time,unit,truth,verdict")).toBe(true);
    expect(row).toContain("golpe,firme,similar,similar");
  });

  it("separa las muestras por loseta y por golpe (los datos antiguos cuentan como golpe)", () => {
    const old = s(1, "firme", "similar");
    const tile = { ...s(2, "hueca", "distinto"), unit: "loseta" as const };
    expect(byUnit([old, tile], "golpe")).toEqual([old]);
    expect(byUnit([old, tile], "loseta")).toEqual([tile]);
    const csv = toCsv([old, tile]).split(String.fromCharCode(10));
    expect(csv[0].split(",")[2]).toBe("unit");
    expect(csv[1].split(",")[2]).toBe("golpe");
    expect(csv[2].split(",")[2]).toBe("loseta");
  });
});
