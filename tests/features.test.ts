import { describe, expect, it } from "vitest";
import { fft, nextPow2 } from "@/lib/audio/fft";
import { compactSpectrum, decayTimeMs, extractFeatures } from "@/lib/audio/features";
import { SR, addNoise, firmTap, hollowTap, tap } from "@/lib/audio/synth";

const cut = (s: Float32Array) => s.subarray(0, Math.round(0.25 * SR));

describe("FFT", () => {
  it("encuentra la frecuencia de una senoidal pura", () => {
    const n = 1024;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.sin((2 * Math.PI * 64 * i) / n);
    fft(re, im);
    let best = 0;
    for (let k = 1; k < n / 2; k++) if (Math.hypot(re[k], im[k]) > Math.hypot(re[best], im[best])) best = k;
    expect(best).toBe(64);
    expect(nextPow2(12000)).toBe(16384);
  });
});

describe("características", () => {
  it("mide la frecuencia dominante", () => {
    const f = extractFeatures(cut(tap({ freqs: [1500], decayMs: 60, amp: 0.5 })), SR);
    expect(Math.abs(f.dominantHz - 1500)).toBeLessThan(10);
  });

  it("mide el decaimiento de 20 dB", () => {
    const s = cut(tap({ freqs: [2000], decayMs: 40, amp: 0.5 }));
    expect(Math.abs(decayTimeMs(s, SR) - 40)).toBeLessThan(5);
  });

  it("casi no depende de la fuerza del golpe", () => {
    const a = extractFeatures(cut(firmTap(1, 0.8)), SR);
    const b = extractFeatures(cut(firmTap(1, 0.1)), SR);
    expect(Math.abs(a.centroidHz - b.centroidHz)).toBeLessThan(1);
    expect(Math.abs(a.decayMs - b.decayMs)).toBeLessThan(0.5);
  });

  it("una loseta hueca sintética suena más grave y más larga", () => {
    const firm = extractFeatures(cut(addNoise(firmTap(2), 0.001)), SR);
    const hollow = extractFeatures(cut(addNoise(hollowTap(2), 0.001)), SR);
    expect(hollow.centroidHz).toBeLessThan(firm.centroidHz);
    expect(hollow.decayMs).toBeGreaterThan(firm.decayMs);
    expect(hollow.lowBandRatio).toBeGreaterThan(firm.lowBandRatio);
    expect(firm.mfcc).toHaveLength(12);
    expect(firm.bandRatios.reduce((a, b) => a + b, 0)).toBeGreaterThan(0.9);
  });

  it("espectro compacto: 0 dB en el máximo", () => {
    const sp = compactSpectrum(cut(firmTap(1)), SR, 64);
    expect(sp.db).toHaveLength(64);
    expect(Math.max(...sp.db)).toBeCloseTo(0, 5);
  });
});
