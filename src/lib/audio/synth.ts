/**
 * Señales SINTÉTICAS: un golpe se modela como una suma de senoidales
 * amortiguadas. Firme ≈ agudo y corto; hueco ≈ más grave y largo.
 * Se usan en las pruebas automáticas y en el modo demo (rotulado "datos de prueba").
 * No reemplazan la validación con losetas reales.
 */
export const SR = 48000;

/** Generador pseudoaleatorio determinista (para que las pruebas sean repetibles). */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0xffffffff;
  };
}

export function noise(len: number, amp: number, seed = 1): Float32Array {
  const r = rng(seed);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) out[i] = (r() * 2 - 1) * amp;
  return out;
}

export function tap(
  opts: { freqs: number[]; decayMs: number; amp: number; lenMs?: number; seed?: number },
): Float32Array {
  const len = Math.round(((opts.lenMs ?? 300) / 1000) * SR);
  const out = new Float32Array(len);
  const tau = opts.decayMs / 1000 / Math.log(10); // caída de 20 dB en decayMs
  const r = rng(opts.seed ?? 7);
  const phases = opts.freqs.map(() => r() * Math.PI * 2);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.exp(-t / tau);
    let v = 0;
    opts.freqs.forEach((f, k) => (v += Math.sin(2 * Math.PI * f * t + phases[k]) / (k + 1)));
    out[i] = (v / opts.freqs.length) * env * opts.amp;
  }
  return out;
}

export function firmTap(seed = 1, amp = 0.5) {
  const r = rng(seed);
  const j = 1 + (r() - 0.5) * 0.04;
  return tap({ freqs: [2400 * j, 3900 * j, 5200 * j], decayMs: 18 * (1 + (r() - 0.5) * 0.1), amp, seed });
}

export function hollowTap(seed = 1, amp = 0.5) {
  const r = rng(seed);
  const j = 1 + (r() - 0.5) * 0.04;
  return tap({ freqs: [520 * j, 900 * j, 1700 * j], decayMs: 70 * (1 + (r() - 0.5) * 0.1), amp, seed });
}

export function concat(...parts: Float32Array[]): Float32Array {
  const len = parts.reduce((a, p) => a + p.length, 0);
  const out = new Float32Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function addNoise(sig: Float32Array, amp: number, seed = 3): Float32Array {
  const n = noise(sig.length, amp, seed);
  return sig.map((v, i) => v + n[i]);
}

export function silence(ms: number) {
  return new Float32Array(Math.round((ms / 1000) * SR));
}

/** Golpe intermedio (adherencia parcial): queda entre firme y hueco. */
export function midTap(seed = 1, amp = 0.5) {
  const r = rng(seed);
  const j = 1 + (r() - 0.5) * 0.04;
  return tap({ freqs: [1150 * j, 1900 * j, 3000 * j], decayMs: 40 * (1 + (r() - 0.5) * 0.1), amp, seed });
}

/** Sonido tipo voz: ataque lento (~40 ms) y sostenido. NO es un golpe. */
export function voiceLike(ms = 400, amp = 0.3, f0 = 180): Float32Array {
  const len = Math.round((ms / 1000) * SR);
  const out = new Float32Array(len);
  for (let i = 0; i < len; i++) {
    const t = i / SR;
    const env = Math.min(1, t / 0.04);
    let v = 0;
    for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * f0 * h * t) / h;
    out[i] = (v / 2.5) * env * amp;
  }
  return out;
}
