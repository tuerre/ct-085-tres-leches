import { describe, expect, it } from "vitest";
import { driestGroup, groupBySound } from "@/lib/audio/assisted";
import { extractFeatures } from "@/lib/audio/features";
import { firmTap, hollowTap, SR } from "@/lib/audio/synth";
import { buildDemoInspection } from "@/lib/demo";
import { factsOf, findingsOf, shareText } from "@/lib/summary";

const tile = (make: (s: number) => Float32Array, seed: number) => [0, 1, 2].map((k) => extractFeatures(make(seed * 10 + k), SR));

describe("referencia asistida", () => {
  it("separa firmes y huecas y señala el grupo seco aunque sea minoría", () => {
    const samples = [tile(hollowTap, 1), tile(firmTap, 2), tile(hollowTap, 3), tile(firmTap, 4), tile(hollowTap, 5)];
    const groups = groupBySound(samples);
    expect(groups.map((g) => [...g.members].sort())).toEqual([[0, 2, 4], [1, 3]]);
    expect(driestGroup(groups)).toBe(1);
  });
});

describe("resumen para compartir", () => {
  const insp = buildDemoInspection();
  it("rotula los datos de prueba, lista hallazgos y no promete seguridad", () => {
    const text = shareText(insp);
    expect(text).toContain("DATOS DE PRUEBA");
    expect(text).toContain("C4: suena distinta");
    expect(text).toContain("no garantiza");
    expect(findingsOf(insp)).toHaveLength(6);
    expect(factsOf(insp).map(([k]) => k)).toContain("Referencia hueca");
  });
});

describe("decisiones del inspector", () => {
  it("lo que confirmó aparece como hallazgo aunque sonara similar", () => {
    const insp = buildDemoInspection();
    insp.tiles.find((t) => t.id === "A1")!.decision = "confirmada";
    expect(findingsOf(insp).map((t) => t.id)).toContain("A1");
    expect(shareText(insp)).toContain("A1: similar al centro (confirmada por el inspector)");
  });
});
