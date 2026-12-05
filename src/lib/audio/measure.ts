/**
 * De golpes detectados a resultados guardables. Funciones puras que unen
 * detección → características → clasificación.
 */
import { buildReference, classifyTile, median, type Calibration } from "./classify";
import { compactSpectrum, extractFeatures } from "./features";
import { compactAudio } from "./compact";
import type { DetectedHit } from "./onset";
import type { Inspection, ReferenceSet, TileResult } from "../types";

/** Índice del golpe más "central" según el centroide (para escuchar y graficar). */
function representativeIndex(centroids: number[]): number {
  const m = median(centroids);
  let best = 0;
  centroids.forEach((c, i) => {
    if (Math.abs(c - m) < Math.abs(centroids[best] - m)) best = i;
  });
  return best;
}

export function buildReferenceSet(hits: DetectedHit[]): ReferenceSet {
  const features = hits.map((h) => extractFeatures(h.samples, h.sampleRate));
  const rep = hits[representativeIndex(features.map((f) => f.centroidHz))];
  return {
    hits: features,
    model: buildReference(features),
    audio: compactAudio(rep.samples, rep.sampleRate),
    spectrum: compactSpectrum(rep.samples, rep.sampleRate),
  };
}

export function calibrationOf(insp: Pick<Inspection, "firm" | "hollow">): Calibration | null {
  if (!insp.firm) return null;
  return { firm: insp.firm.model, hollow: insp.hollow?.model };
}

export function measureTile(
  cal: Calibration,
  hits: DetectedHit[],
  source: TileResult["source"] = "microfono",
): TileResult {
  const features = hits.map((h) => extractFeatures(h.samples, h.sampleRate));
  const c = classifyTile(cal, features);
  const med = c.perHit[c.medianIndex];
  const rep = hits[c.medianIndex];
  return {
    verdict: c.verdict,
    confidence: c.confidence,
    margin: c.margin,
    score: c.score,
    agreement: c.agreement,
    usedHollow: c.usedHollow,
    reason: c.reason,
    distFirm: med.distFirm.total,
    distHollow: med.distHollow?.total,
    ratio: med.ratio,
    z: med.distFirm.z,
    hits: features,
    hitVerdicts: c.perHit.map((p) => p.verdict),
    medianIndex: c.medianIndex,
    audio: compactAudio(rep.samples, rep.sampleRate),
    spectrum: compactSpectrum(rep.samples, rep.sampleRate),
    measuredAt: new Date().toISOString(),
    source,
  };
}
