import { describe, expect, it } from "vitest";
import { buildReference, classifyHit, classifyTile, referenceQuality, verdictFromScore } from "@/lib/audio/classify";
import { extractFeatures } from "@/lib/audio/features";
import { SR, addNoise, firmTap, hollowTap } from "@/lib/audio/synth";

const feat = (s: Float32Array, seed: number) =>
  extractFeatures(addNoise(s, 0.002, seed).subarray(0, Math.round(0.25 * SR)), SR);

const firmRef = [1, 2, 3, 4, 5].map((s) => feat(firmTap(s), s));
const hollowRef = [11, 12, 13, 14, 15].map((s) => feat(hollowTap(s), s));

describe("clasificación con solo referencia firme", () => {
  const cal = { firm: buildReference(firmRef) };

  it("una loseta firme nueva sale similar", () => {
    const r = classifyTile(cal, [21, 22, 23].map((s) => feat(firmTap(s), s)));
    expect(r.verdict).toBe("similar");
    expect(r.agreement).toBe(true);
    expect(r.confidence).not.toBe("alta"); // sin referencia hueca el tope es "media"
  });

  it("una loseta hueca sale distinta y explica por qué", () => {
    const r = classifyTile(cal, [31, 32, 33].map((s) => feat(hollowTap(s), s)));
    expect(r.verdict).toBe("distinto");
    expect(r.reason).toMatch(/más grave/);
    expect(r.reason).toMatch(/tarda más en apagarse/);
  });

  it("si los golpes se contradicen, el resultado es dudoso", () => {
    const r = classifyTile(cal, [feat(firmTap(41), 41), feat(hollowTap(42), 42), feat(firmTap(43), 43)]);
    // La mediana es firme, pero un golpe dice "distinto": no coinciden.
    expect(r.agreement).toBe(false);
    expect(r.verdict).toBe("dudoso");
  });
});

describe("clasificación con ambas referencias", () => {
  const cal = { firm: buildReference(firmRef), hollow: buildReference(hollowRef) };

  it("separa firme de hueca", () => {
    expect(classifyHit(cal, feat(firmTap(51), 51)).verdict).toBe("similar");
    expect(classifyHit(cal, feat(hollowTap(52), 52)).verdict).toBe("distinto");
  });

  it("puede dar confianza alta cuando ambos grupos son claros", () => {
    const r = classifyTile(cal, [61, 62, 63].map((s) => feat(hollowTap(s), s)));
    expect(r.verdict).toBe("distinto");
    expect(r.usedHollow).toBe(true);
    expect(r.confidence).toBe("alta");
  });

  it("el punto medio entre referencias es dudoso", () => {
    expect(verdictFromScore(0.5, true)).toBe("dudoso");
    expect(verdictFromScore(0.2, true)).toBe("similar");
    expect(verdictFromScore(0.8, true)).toBe("distinto");
  });
});

describe("calidad de la referencia", () => {
  it("una referencia consistente es buena y sin atípicos", () => {
    const q = referenceQuality(firmRef);
    expect(q.outliers).toEqual([]);
    expect(q.level).toBe("buena");
  });

  it("detecta un golpe mal dado dentro de la referencia", () => {
    const mixed = [...firmRef.slice(0, 4), feat(hollowTap(99), 99), firmRef[4]];
    const q = referenceQuality(mixed);
    expect(q.outliers).toEqual([4]);
  });
});
