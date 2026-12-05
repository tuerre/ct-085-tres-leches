/**
 * Puente con el navegador: micrófono → AudioWorklet → bloques de muestras.
 * Es la única parte del análisis que toca APIs del navegador; todo lo demás
 * (detección, características, clasificación) son funciones puras.
 */
import { AUDIO_CONFIG } from "./config";

export type ChunkListener = (chunk: Float32Array) => void;

export interface AudioEngine {
  context: AudioContext;
  analyser: AnalyserNode;
  sampleRate: number;
  subscribe(listener: ChunkListener): () => void;
  /** Graba durante `ms` milisegundos y devuelve todas las muestras. */
  record(ms: number): Promise<Float32Array>;
  stop(): void;
}

export type MicErrorKind = "denied" | "unsupported" | "insecure" | "notfound" | "error";

export class MicError extends Error {
  constructor(
    public kind: MicErrorKind,
    message: string,
  ) {
    super(message);
  }
}

export async function startAudioEngine(): Promise<AudioEngine> {
  if (typeof window === "undefined") throw new MicError("unsupported", "Solo en el navegador.");
  if (!window.isSecureContext) {
    throw new MicError("insecure", "El micrófono requiere HTTPS (o localhost).");
  }
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new MicError("unsupported", "Este navegador no permite usar el micrófono.");
  }

  // El contexto se crea ANTES de pedir el micrófono, todavía dentro del toque
  // del usuario: iOS solo permite arrancar el audio en respuesta a un gesto.
  const AudioCtx: typeof AudioContext =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const context = new AudioCtx();
  void context.resume().catch(() => undefined);

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { ...AUDIO_CONFIG.micConstraints },
      video: false,
    });
  } catch (err) {
    void context.close().catch(() => undefined);
    const name = (err as DOMException)?.name;
    if (name === "NotAllowedError" || name === "SecurityError") {
      throw new MicError("denied", "Permiso de micrófono denegado.");
    }
    if (name === "NotFoundError" || name === "OverconstrainedError") {
      throw new MicError("notfound", "No se encontró un micrófono disponible.");
    }
    throw new MicError("error", "No se pudo abrir el micrófono.");
  }

  // Si el contexto se reanudó tarde (iOS), intentar otra vez ahora.
  if (context.state === "suspended") await context.resume().catch(() => undefined);

  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 1024;
  analyser.smoothingTimeConstant = 0.6;
  source.connect(analyser);

  // Salida silenciosa: algunos navegadores solo procesan nodos conectados al destino.
  const mute = context.createGain();
  mute.gain.value = 0;
  mute.connect(context.destination);

  const listeners = new Set<ChunkListener>();
  const emit = (chunk: Float32Array) => listeners.forEach((l) => l(chunk));

  let worklet: AudioWorkletNode | null = null;
  let legacy: ScriptProcessorNode | null = null;
  try {
    await context.audioWorklet.addModule("/worklets/capture-processor.js");
    worklet = new AudioWorkletNode(context, "capture-processor", {
      numberOfInputs: 1,
      numberOfOutputs: 1,
      channelCount: 1,
    });
    worklet.port.onmessage = (e: MessageEvent<Float32Array>) => emit(e.data);
    source.connect(worklet);
    worklet.connect(mute);
  } catch {
    // Respaldo para navegadores sin AudioWorklet (obsoleto, pero funciona).
    legacy = context.createScriptProcessor(1024, 1, 1);
    legacy.onaudioprocess = (e) => emit(new Float32Array(e.inputBuffer.getChannelData(0)));
    source.connect(legacy);
    legacy.connect(mute);
  }

  const engine: AudioEngine = {
    context,
    analyser,
    sampleRate: context.sampleRate,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    record(ms) {
      const target = Math.round((ms / 1000) * context.sampleRate);
      const out = new Float32Array(target);
      let filled = 0;
      return new Promise((resolve) => {
        const off = engine.subscribe((chunk) => {
          const n = Math.min(chunk.length, target - filled);
          out.set(chunk.subarray(0, n), filled);
          filled += n;
          if (filled >= target) {
            off();
            resolve(out);
          }
        });
      });
    },
    stop() {
      listeners.clear();
      try {
        worklet?.port.close();
        worklet?.disconnect();
        legacy?.disconnect();
        source.disconnect();
      } catch {
        /* ya desconectado */
      }
      stream.getTracks().forEach((t) => t.stop());
      void context.close().catch(() => undefined);
    },
  };
  return engine;
}

/** Decodifica un archivo de audio subido a muestras mono. */
export async function decodeAudioFile(file: File): Promise<{ samples: Float32Array; sampleRate: number }> {
  const buf = await file.arrayBuffer();
  const AudioCtx: typeof AudioContext =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const audio = await ctx.decodeAudioData(buf);
    const ch0 = audio.getChannelData(0);
    let samples: Float32Array;
    if (audio.numberOfChannels > 1) {
      const ch1 = audio.getChannelData(1);
      samples = new Float32Array(ch0.length);
      for (let i = 0; i < ch0.length; i++) samples[i] = (ch0[i] + ch1[i]) / 2;
    } else {
      samples = new Float32Array(ch0);
    }
    return { samples, sampleRate: audio.sampleRate };
  } finally {
    void ctx.close().catch(() => undefined);
  }
}

/** Convierte muestras a WAV (16 bits) para reproducir o descargar. */
export function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (o: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(o + i, s.charCodeAt(i));
  };
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  return new Blob([buffer], { type: "audio/wav" });
}
