/** Reproduce un golpe guardado (audio compacto) con Web Audio. */
import type { CompactAudio } from "../types";
import { expandAudio } from "./compact";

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
