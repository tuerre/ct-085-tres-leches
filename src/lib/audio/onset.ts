/**
 * Detección de golpes por umbral de energía sobre el ruido de fondo.
 * Sin dependencias del navegador: recibe bloques de muestras y devuelve golpes.
 * Se usa igual con el micrófono en vivo que con archivos de audio subidos.
 */
import { AUDIO_CONFIG } from "./config";
import { powerSpectrum } from "./fft";

export type HitStatus = "ok" | "saturado" | "debil" | "ruido" | "no_golpe";

export interface DetectedHit {
  /** Recorte de ~250 ms desde el inicio del golpe (sin normalizar). */
  samples: Float32Array;
  sampleRate: number;
  /** Pico absoluto (0–1). */
  peak: number;
  /** Relación pico/ruido en dB. */
  snrDb: number;
  /** Ruido de fondo (RMS) en el momento del golpe. */
  noiseRms: number;
  /** Instante del inicio en segundos desde que empezó el detector. */
  time: number;
  status: HitStatus;
}

export function rms(data: ArrayLike<number>, start = 0, end = data.length): number {
  let sum = 0;
  for (let i = start; i < end; i++) sum += data[i] * data[i];
  const n = end - start;
  return n > 0 ? Math.sqrt(sum / n) : 0;
}

export function toDb(value: number): number {
  return 20 * Math.log10(Math.max(value, 1e-9));
}

/** Clasifica un recorte ya capturado: saturado, débil u ok. Función pura. */
export function assessHit(
  samples: Float32Array,
  noiseRms: number,
  cfg = AUDIO_CONFIG,
  sampleRate?: number,
): { peak: number; snrDb: number; status: HitStatus } {
  let peak = 0;
  let clipped = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
    if (a >= cfg.clipLevel) clipped++;
  }
  const snrDb = toDb(peak) - toDb(Math.max(noiseRms, 1e-6));
  let status: HitStatus = "ok";
  if (clipped >= cfg.clipMaxSamples) status = "saturado";
  else if (snrDb < cfg.minSnrDb) status = "debil";
  else {
    const sr = sampleRate ?? sampleRateOf(samples, cfg);
    if (!looksLikeTap(samples, sr, cfg) || looksLikeNoiseBurst(samples, sr, cfg)) status = "no_golpe";
    else if (headroomDb(samples, sr, noiseRms) < cfg.minHeadroomDb) status = "ruido";
  }
  return { peak, snrDb, status };
}

/** Pico de la envolvente RMS (1 ms) respecto al ruido de fondo, en dB. */
export function headroomDb(samples: Float32Array, sampleRate: number, noiseRms: number): number {
  const frame = Math.max(1, Math.round(sampleRate / 1000));
  let top = 0;
  for (let i = 0; i + frame <= samples.length; i += frame) top = Math.max(top, rms(samples, i, i + frame));
  return toDb(top) - toDb(Math.max(noiseRms, 1e-6));
}

/** ¿Es un estallido de ruido (palmada, roce) y no una resonancia? Planitud espectral de los primeros 30 ms. */
export function looksLikeNoiseBurst(samples: Float32Array, sampleRate: number, cfg = AUDIO_CONFIG): boolean {
  const { power, binHz } = powerSpectrum(samples.subarray(0, Math.round(sampleRate * 0.03)), sampleRate);
  const [fMin, fMax] = cfg.dominantRange;
  let logSum = 0;
  let sum = 0;
  let n = 0;
  for (let k = Math.ceil(fMin / binHz); k <= Math.min(power.length - 1, Math.floor(fMax / binHz)); k++) {
    logSum += Math.log(power[k] + 1e-20);
    sum += power[k];
    n++;
  }
  return n > 0 && Math.exp(logSum / n) / (sum / n + 1e-20) > cfg.maxFlatness;
}

/** La frecuencia de muestreo se deduce de la longitud del recorte (siempre windowMs). */
function sampleRateOf(samples: Float32Array, cfg: typeof AUDIO_CONFIG) {
  return Math.round(samples.length / (cfg.windowMs / 1000));
}

/**
 * ¿Tiene forma de golpe? Ataque rápido (llega al pico en pocos ms) y cola
 * apagada al final del recorte. Función pura, sobre la envolvente RMS de 1 ms.
 */
export function looksLikeTap(samples: Float32Array, sampleRate: number, cfg = AUDIO_CONFIG): boolean {
  const frame = Math.max(1, Math.round(sampleRate / 1000));
  const env: number[] = [];
  for (let i = 0; i + frame <= samples.length; i += frame) env.push(rms(samples, i, i + frame));
  if (env.length < 10) return true;
  let peakIdx = 0;
  for (let i = 1; i < env.length; i++) if (env[i] > env[peakIdx]) peakIdx = i;
  const peak = env[peakIdx];
  let start = peakIdx;
  while (start > 0 && env[start - 1] > peak * 0.1) start--;
  const attackMs = ((peakIdx - start) * frame * 1000) / sampleRate;
  const tailFrames = Math.max(1, Math.round(cfg.tailWindowMs));
  const tail = env.slice(-tailFrames);
  const tailRms = Math.sqrt(tail.reduce((a, v) => a + v * v, 0) / tail.length);
  const tailDb = toDb(tailRms) - toDb(peak);
  return attackMs <= cfg.maxAttackMs && tailDb <= cfg.maxTailDb;
}

/**
 * Detector en streaming. Estado interno mínimo:
 *  - un búfer circular de "pre-roll" para no perder el ataque,
 *  - el recorte en curso,
 *  - el ruido de fondo, que se adapta lentamente entre golpes.
 */
export class HitDetector {
  private readonly sampleRate: number;
  private readonly cfg: typeof AUDIO_CONFIG;
  private noiseRms: number;
  private readonly windowLen: number;
  private readonly preRollLen: number;
  private readonly refractoryLen: number;

  private preRoll: Float32Array;
  private preRollPos = 0;
  private preRollFilled = 0;

  private capture: Float32Array | null = null;
  private captureLen = 0;
  private captureStartSample = 0;
  private refractoryLeft = 0;
  private totalSamples = 0;

  /** Bloque parcial pendiente (los bloques de entrada pueden no ser múltiplos del hop). */
  private pending: Float32Array;
  private pendingLen = 0;

  constructor(sampleRate: number, initialNoiseRms: number, cfg = AUDIO_CONFIG) {
    this.sampleRate = sampleRate;
    this.cfg = cfg;
    this.noiseRms = Math.max(initialNoiseRms, 1e-5);
    this.windowLen = Math.round((cfg.windowMs / 1000) * sampleRate);
    this.preRollLen = Math.max(1, Math.round((cfg.preRollMs / 1000) * sampleRate));
    this.refractoryLen = Math.round((cfg.refractoryMs / 1000) * sampleRate);
    this.preRoll = new Float32Array(this.preRollLen);
    this.pending = new Float32Array(cfg.hopSize);
  }

  get currentNoiseRms(): number {
    return this.noiseRms;
  }

  /** Procesa un bloque de muestras y devuelve los golpes completados en él. */
  process(block: ArrayLike<number>): DetectedHit[] {
    const hits: DetectedHit[] = [];
    const hop = this.cfg.hopSize;
    for (let i = 0; i < block.length; i++) {
      this.pending[this.pendingLen++] = block[i];
      if (this.pendingLen === hop) {
        const hit = this.processHop(this.pending);
        if (hit) hits.push(hit);
        this.pendingLen = 0;
      }
    }
    return hits;
  }

  private processHop(frame: Float32Array): DetectedHit | null {
    const cfg = this.cfg;
    let completed: DetectedHit | null = null;

    if (this.capture) {
      // Capturando: copiar hasta llenar la ventana. Los rebotes quedan dentro del recorte.
      for (let i = 0; i < frame.length && this.captureLen < this.windowLen; i++) {
        this.capture[this.captureLen++] = frame[i];
      }
      if (this.captureLen >= this.windowLen) {
        const samples = this.capture;
        const { peak, snrDb, status } = assessHit(samples, this.noiseRms, cfg, this.sampleRate);
        completed = {
          samples,
          sampleRate: this.sampleRate,
          peak,
          snrDb,
          noiseRms: this.noiseRms,
          time: this.captureStartSample / this.sampleRate,
          status,
        };
        this.capture = null;
        this.captureLen = 0;
        this.refractoryLeft = this.refractoryLen;
      }
    } else if (this.refractoryLeft > 0) {
      this.refractoryLeft -= frame.length;
    } else {
      const level = rms(frame);
      const threshold = Math.max(this.noiseRms * cfg.onsetFactor, cfg.onsetMinRms);
      if (level > threshold) {
        // Inicio de golpe: arrancar el recorte con el pre-roll + este bloque.
        this.capture = new Float32Array(this.windowLen);
        this.captureLen = 0;
        const n = this.preRollFilled;
        for (let k = 0; k < n; k++) {
          const idx = (this.preRollPos - n + k + this.preRollLen) % this.preRollLen;
          this.capture[this.captureLen++] = this.preRoll[idx];
        }
        this.captureStartSample = this.totalSamples - n;
        for (let i = 0; i < frame.length && this.captureLen < this.windowLen; i++) {
          this.capture[this.captureLen++] = frame[i];
        }
      } else {
        // Silencio: el ruido de fondo se adapta despacio (sigue cambios del ambiente).
        this.noiseRms += (level - this.noiseRms) * cfg.noiseAdaptRate;
        this.noiseRms = Math.max(this.noiseRms, 1e-5);
      }
    }

    // Mantener el pre-roll con las últimas muestras.
    for (let i = 0; i < frame.length; i++) {
      this.preRoll[this.preRollPos] = frame[i];
      this.preRollPos = (this.preRollPos + 1) % this.preRollLen;
    }
    this.preRollFilled = Math.min(this.preRollLen, this.preRollFilled + frame.length);
    this.totalSamples += frame.length;
    return completed;
  }
}

/**
 * Versión fuera de línea (archivos subidos): estima el ruido con el percentil 20
 * de la energía por bloque y detecta todos los golpes del archivo.
 */
export function detectHitsInBuffer(
  samples: Float32Array,
  sampleRate: number,
  cfg = AUDIO_CONFIG,
): DetectedHit[] {
  const noise = estimateNoiseRms(samples, cfg.hopSize);
  const detector = new HitDetector(sampleRate, noise, cfg);
  const hits = detector.process(samples);
  // Si el archivo termina en medio de un golpe, completar con silencio.
  hits.push(...detector.process(new Float32Array(Math.round((cfg.windowMs / 1000) * sampleRate))));
  return hits;
}

export function estimateNoiseRms(samples: Float32Array, hop: number): number {
  const levels: number[] = [];
  for (let i = 0; i + hop <= samples.length; i += hop) levels.push(rms(samples, i, i + hop));
  if (levels.length === 0) return 1e-4;
  levels.sort((a, b) => a - b);
  return Math.max(levels[Math.floor(levels.length * 0.2)], 1e-5);
}

/** Resumen de una medición de ruido ambiental. */
export function summarizeNoise(samples: Float32Array, cfg = AUDIO_CONFIG) {
  const level = rms(samples);
  const db = toDb(level);
  return { rms: Math.max(level, 1e-5), db, high: db > cfg.noiseHighDb };
}
