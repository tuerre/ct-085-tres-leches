"use client";
/**
 * Estado del micrófono para la interfaz: idle → solicitando → listo, o un error claro.
 * El motor se cierra al desmontar el componente.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { startAudioEngine, MicError, type AudioEngine, type MicErrorKind } from "@/lib/audio/engine";
import { HitDetector, type DetectedHit } from "@/lib/audio/onset";

export type MicStatus = "idle" | "requesting" | "ready" | MicErrorKind;

export const MIC_MESSAGES: Record<MicErrorKind, string> = {
  denied:
    "Permiso de micrófono denegado. Actívalo en la configuración del navegador (icono del candado junto a la dirección) y vuelve a intentar.",
  unsupported: "Este navegador no permite usar el micrófono. Prueba con Chrome o Safari actualizados.",
  insecure: "El micrófono solo funciona en una conexión segura (HTTPS).",
  notfound: "No se encontró un micrófono disponible en este dispositivo.",
  error: "No se pudo abrir el micrófono. Cierra otras apps que lo estén usando y vuelve a intentar.",
};

export function useAudioEngine() {
  const [status, setStatus] = useState<MicStatus>("idle");
  const [engine, setEngine] = useState<AudioEngine | null>(null);
  const engineRef = useRef<AudioEngine | null>(null);

  const start = useCallback(async () => {
    if (engineRef.current) return engineRef.current;
    setStatus("requesting");
    try {
      const e = await startAudioEngine();
      engineRef.current = e;
      setEngine(e);
      setStatus("ready");
      return e;
    } catch (err) {
      setStatus(err instanceof MicError ? err.kind : "error");
      return null;
    }
  }, []);

  const stop = useCallback(() => {
    engineRef.current?.stop();
    engineRef.current = null;
    setEngine(null);
    setStatus("idle");
  }, []);

  useEffect(() => () => engineRef.current?.stop(), []);

  return { status, engine, start, stop };
}

/**
 * Escucha golpes mientras `active` sea true. Llama a onHit con cada golpe
 * (ok, saturado o débil: la interfaz decide qué hacer con cada uno).
 */
export function useHitListener(
  engine: AudioEngine | null,
  noiseRms: number | null,
  active: boolean,
  onHit: (hit: DetectedHit) => void,
) {
  const cb = useRef(onHit);
  useEffect(() => {
    cb.current = onHit;
  }, [onHit]);

  useEffect(() => {
    if (!engine || noiseRms == null || !active) return;
    const detector = new HitDetector(engine.sampleRate, noiseRms);
    return engine.subscribe((chunk) => {
      for (const hit of detector.process(chunk)) cb.current(hit);
    });
  }, [engine, noiseRms, active]);
}
