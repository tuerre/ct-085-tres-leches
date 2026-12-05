"use client";
/**
 * Mantiene la pantalla encendida mientras `active` sea true (Screen Wake Lock API).
 * En obra la persona tiene las manos ocupadas: que la pantalla no se apague a mitad del piso.
 * Si el navegador no lo soporta, no hace nada.
 */
import { useEffect } from "react";

type WakeLockSentinelLike = { release: () => Promise<void> };

export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinelLike | null = null;
    let cancelled = false;
    const request = async () => {
      try {
        const l = await (navigator as unknown as { wakeLock: { request: (t: "screen") => Promise<WakeLockSentinelLike> } }).wakeLock.request("screen");
        if (cancelled) void l.release();
        else lock = l;
      } catch {
        /* p. ej. batería baja: se ignora */
      }
    };
    void request();
    // El bloqueo se pierde al cambiar de pestaña: se pide de nuevo al volver.
    const onVisible = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release().catch(() => undefined);
    };
  }, [active]);
}
