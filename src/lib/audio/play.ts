/** Reproduce golpes con Web Audio: los guardados (audio compacto) y los sintéticos de ejemplo. */
import type { CompactAudio } from "../types";
import { expandAudio } from "./compact";
import { firmTap, hollowTap, SR } from "./synth";

let ctx: AudioContext | null = null;

export function playCompact(a: CompactAudio): void {
  ctx ??= new AudioContext();
  void ctx.resume();
  const data = expandAudio(a);
  const buf = ctx.createBuffer(1, data.length, a.rate);
  buf.copyToChannel(new Float32Array(data), 0);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.connect(ctx.destination);
  src.start();
}

/**
 * Golpe SINTÉTICO de ejemplo (firme o hueco), para el inicio y la guía.
 * Solo tras un gesto de la persona (los navegadores bloquean el audio sin él).
 */
export function playSynthTap(kind: "firme" | "hueca", seed = 1): void {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const data = kind === "firme" ? firmTap(seed, 0.6) : hollowTap(seed, 0.6);
    const buf = ctx.createBuffer(1, data.length, SR);
    buf.copyToChannel(new Float32Array(data), 0);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(ctx.destination);
    src.start();
  } catch {
    /* sin audio: la interfaz sigue funcionando */
  }
}
