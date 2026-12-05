/**
 * Referencia asistida: cuando la persona no sabe qué loseta está firme, golpea
 * varias y aquí se agrupan las que suenan parecido. La app PROPONE; la persona
 * confirma. Ojo: si casi todo el piso está hueco, el grupo mayor será el hueco.
 */
import { AUDIO_CONFIG } from "./config";
import { buildReference, distanceTo, median } from "./classify";
import type { HitFeatures } from "./features";

export interface SoundGroup {
  /** Índices de las muestras (losetas golpeadas) que suenan parecido. */
  members: number[];
  dominantHz: number;
  decayMs: number;
}

/** Distancia simétrica entre dos losetas (cada una con sus golpes). */
function between(a: HitFeatures[], b: HitFeatures[], cfg = AUDIO_CONFIG): number {
  const one = (ref: HitFeatures[], other: HitFeatures[]) => {
    const model = buildReference(ref, cfg);
    return median(other.map((h) => distanceTo(model, h, cfg).total));
  };
  return (one(a, b) + one(b, a)) / 2;
}

/** Agrupa de mayor a menor: la muestra con más vecinas parecidas forma el primer grupo, y así. */
export function groupBySound(samples: HitFeatures[][], cfg = AUDIO_CONFIG): SoundGroup[] {
  const near = samples.map((a, i) => samples.map((b, j) => i === j || between(a, b, cfg) <= cfg.assistedMaxDistance));
  const left = new Set(samples.keys());
  const groups: SoundGroup[] = [];
  while (left.size) {
    let best: number[] = [];
    for (const i of left) {
      const members = [...left].filter((j) => near[i][j]);
      if (members.length > best.length) best = members;
    }
    best.forEach((i) => left.delete(i));
    const hits = best.flatMap((i) => samples[i]);
    groups.push({ members: best, dominantHz: median(hits.map((h) => h.dominantHz)), decayMs: median(hits.map((h) => h.decayMs)) });
  }
  return groups.sort((a, b) => b.members.length - a.members.length);
}

/** Índice del grupo que suena más seco (apaga antes): en cerámica suele ser el bien adherido. */
export function driestGroup(groups: SoundGroup[]): number {
  return groups.reduce((best, g, i) => (g.decayMs < groups[best].decayMs ? i : best), 0);
}
