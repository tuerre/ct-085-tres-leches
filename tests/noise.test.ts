/**
 * Robustez con bulla (señales sintéticas). La referencia se graba en silencio y
 * las losetas se miden con ruido de fondo: una loseta firme nunca debe salir
 * "distinto"; si el ruido no deja medir, el golpe se rechaza y se avisa.
 */
import { describe, expect, it } from "vitest";
import { detectHitsInBuffer } from "@/lib/audio/onset";
import { extractFeatures } from "@/lib/audio/features";
import { buildReference, classifyHit, type Calibration } from "@/lib/audio/classify";
import { addNoise, concat, hollowTap, noise, silence, SR, tap, rng } from "@/lib/audio/synth";

/** Golpe firme "realista": modos + ataque de banda ancha + variación entre golpes. */
function realFirm(seed: number, amp = 0.5) {
  const r = rng(seed * 97 + 5);
  const j = 1 + (r() - 0.5) * 0.03;
  const s = tap({ freqs: [2400 * j, 3900 * j, 5200 * j], decayMs: 18 * (1 + (r() - 0.5) * 0.15), amp, seed });
  const click = noise(Math.round(SR * 0.004), amp * 0.4, seed + 11);
  for (let i = 0; i < click.length; i++) s[i] += click[i] * (1 - i / click.length);
  return s;
}

const record = (sig: Float32Array, bg: number, seed: number) =>
  detectHitsInBuffer(addNoise(concat(silence(400), sig, silence(400)), bg, seed), SR);

const featuresOf = (sig: Float32Array, seed: number) => {
  const h = record(sig, 0.001, seed)[0];
  return extractFeatures(h.samples, h.sampleRate);
};

const REF = [1, 2, 3, 4, 5];
const firmOnly: Calibration = { firm: buildReference(REF.map((i) => featuresOf(realFirm(i), i))) };
const both: Calibration = {
  firm: buildReference(REF.map((i) => featuresOf(realFirm(i), i))),
  hollow: buildReference(REF.map((i) => featuresOf(hollowTap(i), i + 50))),
};

/** Mide N golpes y cuenta veredictos de los aceptados, rechazados y no oídos. */
function run(cal: Calibration, gen: (i: number) => Float32Array, bg: number, n = 40) {
  const c = { similar: 0, dudoso: 0, distinto: 0, rechazado: 0, nada: 0 };
  for (let i = 0; i < n; i++) {
    const h = record(gen(100 + i), bg, 900 + i)[0];
    if (!h) c.nada++;
    else if (h.status !== "ok") c.rechazado++;
    else c[classifyHit(cal, extractFeatures(h.samples, h.sampleRate)).verdict]++;
  }
  return c;
}

describe("con bulla no se acusan losetas buenas", () => {
  for (const bg of [0.006, 0.012]) {
    for (const amp of [0.5, 0.35, 0.25, 0.2, 0.15]) {
      it(`firme, ruido ${bg}, golpe ${amp}: cero "distinto" y nunca en silencio`, () => {
        for (const cal of [firmOnly, both]) {
          const c = run(cal, (i) => realFirm(i, amp), bg);
          expect(c.distinto).toBe(0);
          expect(c.nada).toBe(0);
        }
      });
    }
  }

  it("con ruido moderado y golpe normal, la mayoría se mide y sale similar", () => {
    const c = run(firmOnly, (i) => realFirm(i, 0.5), 0.006);
    expect(c.similar).toBeGreaterThanOrEqual(36);
  });

  it("las huecas se siguen detectando, en silencio y con ruido moderado", () => {
    for (const bg of [0.001, 0.006]) {
      expect(run(firmOnly, (i) => hollowTap(i), bg).distinto).toBeGreaterThanOrEqual(38);
      expect(run(both, (i) => hollowTap(i), bg).distinto).toBeGreaterThanOrEqual(38);
    }
  });

  it("una palmada (ruido corto) no cuenta como golpe de loseta", () => {
    for (let s = 1; s <= 10; s++) {
      const clap = noise(Math.round(SR * 0.04), 0.6, s).map((v, i) => v * Math.exp(-i / (SR * 0.006)));
      expect(record(clap, 0.001, s)[0]?.status).not.toBe("ok");
    }
  });
});
