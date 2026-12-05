/**
 * Audio compacto para guardar en localStorage: se remuestrea a ~16 kHz
 * (promedio por bloques) y se guarda en PCM 16 bits base64 (~11 KB por golpe).
 * Solo sirve para escuchar y dibujar: las características se calculan antes,
 * con la señal original a frecuencia completa.
 */
import type { CompactAudio } from "../types";

export function compactAudio(samples: Float32Array, sampleRate: number, targetRate = 16000): CompactAudio {
  const factor = Math.max(1, Math.round(sampleRate / targetRate));
  const n = Math.floor(samples.length / factor);
  const bytes = new Uint8Array(n * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let k = 0; k < factor; k++) s += samples[i * factor + k];
    const v = Math.max(-1, Math.min(1, s / factor));
    view.setInt16(i * 2, Math.round(v * 32767), true);
  }
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return { rate: Math.round(sampleRate / factor), b64: btoa(bin) };
}

export function expandAudio(a: CompactAudio): Float32Array {
  const bin = atob(a.b64);
  const view = new DataView(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) view.setUint8(i, bin.charCodeAt(i));
  const out = new Float32Array(bin.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / 32767;
  return out;
}
