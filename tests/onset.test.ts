import { describe, expect, it } from "vitest";
import { HitDetector, assessHit, detectHitsInBuffer, summarizeNoise } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { SR, addNoise, concat, firmTap, hollowTap, noise, silence, tap } from "./synth";

describe("detección de golpes", () => {
  it("detecta tres golpes separados y recorta 250 ms", () => {
    const sig = addNoise(
      concat(silence(300), firmTap(1), silence(400), firmTap(2), silence(400), hollowTap(3), silence(300)),
      0.001,
    );
    const hits = detectHitsInBuffer(sig, SR);
    expect(hits).toHaveLength(3);
    for (const h of hits) {
      expect(h.samples.length).toBe(Math.round(0.25 * SR));
      expect(h.status).toBe("ok");
    }
    // El primer golpe empieza a ~300 ms.
    expect(hits[0].time).toBeGreaterThan(0.29);
    expect(hits[0].time).toBeLessThan(0.31);
  });

  it("ignora los rebotes dentro de la ventana y el periodo refractario", () => {
    const bounce = firmTap(1).subarray(0, Math.round(0.06 * SR));
    const sig = addNoise(concat(silence(200), bounce, firmTap(2, 0.2), silence(500)), 0.001);
    const hits = detectHitsInBuffer(sig, SR);
    expect(hits).toHaveLength(1);
  });

  it("funciona igual si los bloques llegan en tamaños irregulares", () => {
    const sig = addNoise(concat(silence(200), firmTap(1), silence(500), firmTap(2), silence(300)), 0.001);
    const det = new HitDetector(SR, 0.001);
    const hits = [];
    let i = 0;
    const sizes = [100, 1024, 37, 512, 2048];
    let k = 0;
    while (i < sig.length) {
      const n = sizes[k++ % sizes.length];
      hits.push(...det.process(sig.subarray(i, i + n)));
      i += n;
    }
    expect(hits).toHaveLength(2);
  });

  it("no dispara con ruido de fondo constante", () => {
    const hits = detectHitsInBuffer(noise(SR * 2, 0.01), SR);
    expect(hits).toHaveLength(0);
  });

  it("rechaza golpes saturados", () => {
    const loud = tap({ freqs: [2000], decayMs: 30, amp: 3 }).map((v) => Math.max(-1, Math.min(1, v)));
    expect(assessHit(loud, 0.001).status).toBe("saturado");
  });

  it("rechaza golpes demasiado débiles respecto al ruido", () => {
    const weak = firmTap(1, 0.01);
    expect(assessHit(weak, 0.002).status).toBe("debil");
    expect(assessHit(firmTap(1, 0.5), 0.002).status).toBe("ok");
  });

  it("marca el ruido ambiental alto", () => {
    expect(summarizeNoise(noise(SR, 0.0005)).high).toBe(false);
    expect(summarizeNoise(noise(SR, 0.05)).high).toBe(true);
    expect(AUDIO_CONFIG.noiseHighDb).toBeLessThan(0);
  });
});
