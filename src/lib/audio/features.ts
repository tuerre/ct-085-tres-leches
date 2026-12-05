/**
 * Características acústicas de un golpe. Todas son medibles y repetibles:
 * la misma grabación siempre da los mismos números.
 *
 * Intuición física: una loseta bien adherida suena "seca" (agudo y corto);
 * una con hueco debajo vibra como un tambor (más grave y con más cola).
 */
import { AUDIO_CONFIG } from "./config";
import { powerSpectrum } from "./fft";

export interface HitFeatures {
  /** Frecuencia con más energía (Hz). */
  dominantHz: number;
  /** "Centro de gravedad" del espectro (Hz): más bajo = sonido más grave. */
  centroidHz: number;
  /** Fracción de energía en cada banda de AUDIO_CONFIG.bands (suma ≈ 1). */
  bandRatios: number[];
  /** Fracción de energía por debajo de 1200 Hz (tres primeras bandas). */
  lowBandRatio: number;
  /** Tiempo que tarda en caer 20 dB desde el pico (ms): más largo = más resonancia. */
  decayMs: number;
  /** MFCC 1..12 (se descarta c0 porque depende del volumen). */
  mfcc: number[];
  /** Pico original antes de normalizar (0–1), solo informativo. */
  peak: number;
}

/** Normaliza al pico para que la fuerza del golpe influya poco. */
export function normalizePeak(samples: Float32Array): { data: Float32Array; peak: number } {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
  const data = new Float32Array(samples.length);
  if (peak > 0) for (let i = 0; i < samples.length; i++) data[i] = samples[i] / peak;
  return { data, peak };
}

/** Tiempo de decaimiento desde el pico de la envolvente RMS hasta caer `dropDb`. */
export function decayTimeMs(samples: Float32Array, sampleRate: number, cfg = AUDIO_CONFIG): number {
  const frame = Math.max(1, Math.round((cfg.envelopeFrameMs / 1000) * sampleRate));
  const env: number[] = [];
  for (let i = 0; i + frame <= samples.length; i += frame) {
    let s = 0;
    for (let k = i; k < i + frame; k++) s += samples[k] * samples[k];
    env.push(Math.sqrt(s / frame));
  }
  if (env.length === 0) return 0;
  let peakIdx = 0;
  for (let i = 1; i < env.length; i++) if (env[i] > env[peakIdx]) peakIdx = i;
  const target = env[peakIdx] * Math.pow(10, -cfg.decayDropDb / 20);
  for (let i = peakIdx + 1; i < env.length; i++) {
    if (env[i] <= target) {
      // Interpolación lineal entre cuadros para no cuantizar a 2 ms.
      const prev = env[i - 1];
      const frac = prev === env[i] ? 0 : (prev - target) / (prev - env[i]);
      return ((i - 1 - peakIdx + frac) * frame * 1000) / sampleRate;
    }
  }
  return ((env.length - 1 - peakIdx) * frame * 1000) / sampleRate; // no llegó a caer: tope
}

function hzToMel(f: number) {
  return 2595 * Math.log10(1 + f / 700);
}
function melToHz(m: number) {
  return 700 * (Math.pow(10, m / 2595) - 1);
}

/** MFCC de un solo cuadro (toda la ventana del golpe). */
export function mfccFromPower(
  power: Float64Array,
  binHz: number,
  cfg = AUDIO_CONFIG,
): number[] {
  const [fMin, fMax] = cfg.dominantRange;
  const nF = cfg.melFilters;
  const mMin = hzToMel(fMin);
  const mMax = hzToMel(fMax);
  const centers: number[] = [];
  for (let i = 0; i < nF + 2; i++) centers.push(melToHz(mMin + ((mMax - mMin) * i) / (nF + 1)));
  const energies: number[] = [];
  for (let m = 1; m <= nF; m++) {
    const lo = centers[m - 1];
    const c = centers[m];
    const hi = centers[m + 1];
    let e = 0;
    const kLo = Math.max(0, Math.floor(lo / binHz));
    const kHi = Math.min(power.length - 1, Math.ceil(hi / binHz));
    for (let k = kLo; k <= kHi; k++) {
      const f = k * binHz;
      const w = f < c ? (f - lo) / (c - lo) : (hi - f) / (hi - c);
      if (w > 0) e += w * power[k];
    }
    energies.push(Math.log(e + 1e-12));
  }
  // DCT-II
  const out: number[] = [];
  for (let k = 0; k < cfg.mfccCount; k++) {
    let s = 0;
    for (let m = 0; m < nF; m++) s += energies[m] * Math.cos((Math.PI * k * (m + 0.5)) / nF);
    out.push(s);
  }
  return out.slice(1); // sin c0
}

export function extractFeatures(
  samples: Float32Array,
  sampleRate: number,
  cfg = AUDIO_CONFIG,
): HitFeatures {
  const { data, peak } = normalizePeak(samples);
  const { power, binHz } = powerSpectrum(data, sampleRate);
  const [fMin, fMax] = cfg.dominantRange;
  const kMin = Math.max(1, Math.floor(fMin / binHz));
  const kMax = Math.min(power.length - 1, Math.ceil(fMax / binHz));

  let total = 0;
  let maxP = -1;
  let maxK = kMin;
  let wSum = 0;
  let mSum = 0;
  for (let k = kMin; k <= kMax; k++) {
    const p = power[k];
    total += p;
    if (p > maxP) {
      maxP = p;
      maxK = k;
    }
    const mag = Math.sqrt(p);
    wSum += k * binHz * mag;
    mSum += mag;
  }
  const bandRatios = cfg.bands.map(([lo, hi]) => {
    let e = 0;
    for (let k = Math.ceil(lo / binHz); k <= Math.min(power.length - 1, Math.floor(hi / binHz)); k++) e += power[k];
    return total > 0 ? e / total : 0;
  });

  return {
    dominantHz: maxK * binHz,
    centroidHz: mSum > 0 ? wSum / mSum : 0,
    bandRatios,
    lowBandRatio: bandRatios[0] + bandRatios[1] + bandRatios[2],
    decayMs: decayTimeMs(data, sampleRate, cfg),
    mfcc: mfccFromPower(power, binHz, cfg),
    peak,
  };
}

/**
 * Espectro compacto para mostrar y guardar: `bins` puntos en escala logarítmica
 * de frecuencia, en dB relativos al máximo (0 = máximo, negativo = menos energía).
 */
export function compactSpectrum(
  samples: Float32Array,
  sampleRate: number,
  bins = 96,
  cfg = AUDIO_CONFIG,
): { hz: number[]; db: number[] } {
  const { data } = normalizePeak(samples);
  const { power, binHz } = powerSpectrum(data, sampleRate);
  const [fMin, fMax] = cfg.dominantRange;
  const hz: number[] = [];
  const raw: number[] = [];
  for (let b = 0; b < bins; b++) {
    const lo = fMin * Math.pow(fMax / fMin, b / bins);
    const hi = fMin * Math.pow(fMax / fMin, (b + 1) / bins);
    let e = 0;
    let n = 0;
    for (let k = Math.floor(lo / binHz); k <= Math.min(power.length - 1, Math.ceil(hi / binHz)); k++) {
      e += power[k];
      n++;
    }
    hz.push(Math.round(Math.sqrt(lo * hi)));
    raw.push(n ? e / n : 0);
  }
  const max = Math.max(...raw, 1e-20);
  return { hz, db: raw.map((v) => Math.max(-80, 10 * Math.log10((v + 1e-20) / max))) };
}
