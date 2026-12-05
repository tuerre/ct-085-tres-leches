/**
 * Comparación con la referencia. NO es un modelo entrenado: es una distancia
 * estadística, medible y repetible.
 *
 *  - Con solo referencia firme: ¿cuántas "desviaciones" se aleja este golpe de
 *    la variación normal entre los golpes de referencia?
 *  - Con referencia firme y hueca: ¿a cuál de los dos grupos se parece más?
 *    Si queda entre los dos, "dudoso".
 */
import { AUDIO_CONFIG } from "./config";
import type { HitFeatures } from "./features";

export type Verdict = "similar" | "dudoso" | "distinto";
export type Confidence = "alta" | "media" | "baja";

/** Grupos de características que entran en la distancia. */
export const GROUPS = ["logDominant", "logCentroid", "lowBandRatio", "logDecay", "mfcc"] as const;
export type Group = (typeof GROUPS)[number];

export const GROUP_LABELS: Record<Group, string> = {
  logDominant: "frecuencia dominante",
  logCentroid: "centroide espectral",
  lowBandRatio: "energía en graves (<1200 Hz)",
  logDecay: "tiempo de decaimiento",
  mfcc: "timbre (MFCC)",
};

interface Vec {
  logDominant: number;
  logCentroid: number;
  lowBandRatio: number;
  logDecay: number;
  mfcc: number[];
}

export interface ReferenceModel {
  n: number;
  mean: Vec;
  std: Vec;
}

export interface Calibration {
  firm: ReferenceModel;
  hollow?: ReferenceModel;
}

function toVec(f: HitFeatures): Vec {
  return {
    logDominant: Math.log(Math.max(f.dominantHz, 1)),
    logCentroid: Math.log(Math.max(f.centroidHz, 1)),
    lowBandRatio: f.lowBandRatio,
    logDecay: Math.log(Math.max(f.decayMs, 0.5)),
    mfcc: f.mfcc,
  };
}

function meanStd(values: number[], floor: number) {
  const m = values.reduce((a, b) => a + b, 0) / values.length;
  const v = values.length > 1 ? values.reduce((a, b) => a + (b - m) ** 2, 0) / (values.length - 1) : 0;
  return { m, s: Math.max(Math.sqrt(v), floor) };
}

/** Construye el modelo de referencia (media y variación) a partir de ≥5 golpes. */
export function buildReference(hits: HitFeatures[], cfg = AUDIO_CONFIG): ReferenceModel {
  if (hits.length === 0) throw new Error("Se necesitan golpes de referencia");
  const vecs = hits.map(toVec);
  const scalar = (g: Exclude<Group, "mfcc">) => meanStd(vecs.map((v) => v[g]), cfg.stdFloor[g]);
  const d = scalar("logDominant");
  const c = scalar("logCentroid");
  const l = scalar("lowBandRatio");
  const t = scalar("logDecay");
  const nM = vecs[0].mfcc.length;
  const mm: number[] = [];
  const ms: number[] = [];
  for (let i = 0; i < nM; i++) {
    const r = meanStd(vecs.map((v) => v.mfcc[i]), cfg.stdFloor.mfcc);
    mm.push(r.m);
    ms.push(r.s);
  }
  return {
    n: hits.length,
    mean: { logDominant: d.m, logCentroid: c.m, lowBandRatio: l.m, logDecay: t.m, mfcc: mm },
    std: { logDominant: d.s, logCentroid: c.s, lowBandRatio: l.s, logDecay: t.s, mfcc: ms },
  };
}

export interface DistanceResult {
  /** Distancia combinada (en desviaciones de la referencia). */
  total: number;
  /** Desviación con signo por grupo (+ = mayor que la referencia). En MFCC, sin signo. */
  z: Record<Group, number>;
}

/** Distancia normalizada de un golpe a un modelo de referencia. */
export function distanceTo(model: ReferenceModel, f: HitFeatures, cfg = AUDIO_CONFIG): DistanceResult {
  const v = toVec(f);
  const z = {} as Record<Group, number>;
  for (const g of GROUPS) {
    if (g === "mfcc") {
      let s = 0;
      for (let i = 0; i < v.mfcc.length; i++) s += ((v.mfcc[i] - model.mean.mfcc[i]) / model.std.mfcc[i]) ** 2;
      z.mfcc = Math.sqrt(s / v.mfcc.length);
    } else {
      z[g] = (v[g] - model.mean[g]) / model.std[g];
    }
  }
  let num = 0;
  let den = 0;
  for (const g of GROUPS) {
    num += cfg.weights[g] * z[g] ** 2;
    den += cfg.weights[g];
  }
  return { total: Math.sqrt(num / den), z };
}

export interface HitClassification {
  verdict: Verdict;
  /** Puntaje usado para la mediana: distancia (solo firme) o proporción r (dos referencias). */
  score: number;
  distFirm: DistanceResult;
  distHollow?: DistanceResult;
  ratio?: number;
  outlier: boolean;
}

export function classifyHit(cal: Calibration, f: HitFeatures, cfg = AUDIO_CONFIG): HitClassification {
  const distFirm = distanceTo(cal.firm, f, cfg);
  if (!cal.hollow) {
    const s = distFirm.total;
    return { verdict: verdictFromScore(s, false, cfg), score: s, distFirm, outlier: false };
  }
  const distHollow = distanceTo(cal.hollow, f, cfg);
  const ratio = distFirm.total / (distFirm.total + distHollow.total + 1e-9);
  const outlier = Math.min(distFirm.total, distHollow.total) > cfg.twoRef.outlierDistance;
  return {
    verdict: outlier ? "dudoso" : verdictFromScore(ratio, true, cfg),
    score: ratio,
    distFirm,
    distHollow,
    ratio,
    outlier,
  };
}

export function verdictFromScore(score: number, twoRef: boolean, cfg = AUDIO_CONFIG): Verdict {
  const t = twoRef ? cfg.twoRef : cfg.firmOnly;
  if (score <= t.similarMax) return "similar";
  if (score >= t.differentMin) return "distinto";
  return "dudoso";
}

export interface TileClassification {
  verdict: Verdict;
  confidence: Confidence;
  /** 0–1: margen respecto al umbral más cercano (no es una probabilidad). */
  margin: number;
  /** Puntaje mediano de los golpes. */
  score: number;
  /** Índice del golpe mediano (el que se muestra y se guarda como audio). */
  medianIndex: number;
  perHit: HitClassification[];
  /** true si los golpes no se contradicen. */
  agreement: boolean;
  usedHollow: boolean;
  /** Explicación en una frase, citando valores. */
  reason: string;
}

/** Clasifica una loseta con sus golpes (normalmente 3) usando la mediana. */
export function classifyTile(cal: Calibration, hits: HitFeatures[], cfg = AUDIO_CONFIG): TileClassification {
  if (hits.length === 0) throw new Error("Sin golpes");
  const perHit = hits.map((h) => classifyHit(cal, h, cfg));
  const order = perHit.map((p, i) => ({ s: p.score, i })).sort((a, b) => a.s - b.s);
  const mid = order[Math.floor(order.length / 2)];
  const medianIndex = mid.i;
  const score = mid.s;
  const twoRef = !!cal.hollow;
  const median = perHit[medianIndex];

  let verdict: Verdict = median.outlier ? "dudoso" : verdictFromScore(score, twoRef, cfg);
  const verdicts = new Set(perHit.map((p) => p.verdict));
  // Si un golpe dice "similar" y otro "distinto", los golpes se contradicen.
  const agreement = !(verdicts.has("similar") && verdicts.has("distinto"));
  if (!agreement) verdict = "dudoso";

  // Margen: qué tan lejos queda la mediana del umbral más cercano.
  const t = twoRef ? cfg.twoRef : cfg.firmOnly;
  let margin = 0;
  if (verdict === "similar") margin = (t.similarMax - score) / t.similarMax;
  else if (verdict === "distinto")
    margin = twoRef ? (score - t.differentMin) / (1 - t.differentMin) : (score - t.differentMin) / t.differentMin;
  margin = Math.max(0, Math.min(1, margin));
  if (verdicts.size > 1) margin *= 0.6; // golpes con resultados mezclados → menos confianza

  let confidence: Confidence = margin >= 0.5 ? "alta" : margin >= 0.2 ? "media" : "baja";
  if (verdict === "dudoso") confidence = "baja";
  // Sin referencia hueca no sabemos cómo suena un hueco en esta obra: tope "media".
  if (!twoRef && confidence === "alta") confidence = "media";

  return {
    verdict,
    confidence,
    margin,
    score,
    medianIndex,
    perHit,
    agreement,
    usedHollow: twoRef,
    reason: explain(median, verdict, agreement, twoRef),
  };
}

/** Diferencias respecto a la firme dichas como las diría alguien en obra. */
export function describeDifferences(z: Record<Group, number>): string[] {
  const out: string[] = [];
  const lower = Math.max(-z.logDominant, -z.logCentroid, z.lowBandRatio);
  const higher = Math.max(z.logDominant, z.logCentroid, -z.lowBandRatio);
  if (lower >= 2 && lower >= higher) out.push("suena más grave");
  else if (higher >= 2) out.push("suena más agudo");
  if (z.logDecay >= 2) out.push("tarda más en apagarse");
  else if (z.logDecay <= -2) out.push("se apaga antes");
  if (!out.length && Math.abs(z.mfcc) >= 2) out.push("tiene otro timbre");
  return out;
}

function explain(h: HitClassification, verdict: Verdict, agreement: boolean, twoRef: boolean): string {
  if (!agreement) return "Los golpes no coinciden entre sí (uno parecido a la referencia y otro distinto). Repite los golpes.";
  if (h.outlier) return "El sonido no se parece ni a la loseta firme ni a la hueca. Revisa cómo diste el golpe o si es otro material.";
  const diffs = describeDifferences(h.distFirm.z);
  const detail = diffs.length ? `: ${diffs.join(" y ")}` : "";
  const lead =
    verdict === "similar"
      ? "Suena parecido a la loseta firme."
      : verdict === "distinto"
        ? `Suena distinto a la loseta firme${detail}.`
        : `Queda entre parecido y distinto${detail}.`;
  const numbers = twoRef
    ? `Cercanía a la hueca: ${Math.round(h.ratio! * 100)} %.`
    : `Se aleja ${h.distFirm.total.toFixed(1).replace(".", ",")} veces la variación normal de la referencia.`;
  return `${lead} ${numbers}`;
}

/** Mediana simple (para mostrar valores medidos). */
export function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export interface ReferenceQuality {
  /** Distancia de cada golpe al resto de la referencia (dejándolo fuera). */
  distances: number[];
  /** Índices de golpes atípicos (se descartan de la referencia). */
  outliers: number[];
  /** "buena" | "aceptable" | "irregular" según la mediana de distancias. */
  level: "buena" | "aceptable" | "irregular";
}

/**
 * Calidad de la referencia: cada golpe se compara con los DEMÁS golpes de
 * referencia ("dejar uno fuera"). Un golpe mal dado infla la variación y
 * haría que todo pareciera "similar"; por eso se detecta y se descarta.
 */
export function referenceQuality(hits: HitFeatures[], cfg = AUDIO_CONFIG): ReferenceQuality {
  if (hits.length < 4) return { distances: hits.map(() => 0), outliers: [], level: "aceptable" };
  const distances = hits.map((h, i) => distanceTo(buildReference(hits.filter((_, k) => k !== i), cfg), h, cfg).total);
  // Como máximo se descarta un tercio de los golpes: si hay más "atípicos", la referencia entera es irregular.
  const maxOut = Math.floor(hits.length / 3);
  const outliers = distances
    .map((d, i) => ({ d, i }))
    .filter((x) => x.d > cfg.referenceOutlier)
    .sort((a, b) => b.d - a.d)
    .slice(0, maxOut)
    .map((x) => x.i)
    .sort((a, b) => a - b);
  const kept = distances.filter((_, i) => !outliers.includes(i));
  const med = median(kept);
  const level = med <= 1.5 ? "buena" : med <= 2.5 ? "aceptable" : "irregular";
  return { distances, outliers, level };
}
