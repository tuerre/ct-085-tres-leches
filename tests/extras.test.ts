import { describe, expect, it } from "vitest";
import { driestGroup, groupBySound } from "@/lib/audio/assisted";
import { extractFeatures } from "@/lib/audio/features";
import { firmTap, hollowTap, SR } from "@/lib/audio/synth";

const tile = (make: (s: number) => Float32Array, seed: number) => [0, 1, 2].map((k) => extractFeatures(make(seed * 10 + k), SR));

describe("referencia asistida", () => {
  it("separa firmes y huecas y señala el grupo seco aunque sea minoría", () => {
    const samples = [tile(hollowTap, 1), tile(firmTap, 2), tile(hollowTap, 3), tile(firmTap, 4), tile(hollowTap, 5)];
    const groups = groupBySound(samples);
    expect(groups.map((g) => [...g.members].sort())).toEqual([[0, 2, 4], [1, 3]]);
    expect(driestGroup(groups)).toBe(1);
  });
});
