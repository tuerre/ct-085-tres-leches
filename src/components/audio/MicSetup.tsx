"use client";
/**
 * Pasos compartidos por /captura, /inspeccion y /validar:
 *  1) pedir permiso de micrófono, 2) medir el ruido ambiental 2 s.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { StepShell } from "@/components/ui/StepShell";
import { Readout } from "@/components/ui/kit";
import { LiveRipples } from "./LiveRipples";
import { MIC_MESSAGES, type MicStatus } from "@/hooks/useAudioEngine";
import type { AudioEngine } from "@/lib/audio/engine";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { summarizeNoise } from "@/lib/audio/onset";

export function MicPermission({
  status,
  onStart,
  onFileMode,
  index,
}: {
  status: MicStatus;
  onStart: () => void;
  /** Si se pasa, ofrece seguir sin micrófono subiendo grabaciones. */
  onFileMode?: () => void;
  index?: string;
}) {
  const isError = status !== "idle" && status !== "requesting" && status !== "ready";
  return (
    <StepShell
      index={index}
      label="Micrófono"
      title={
        <>
          Activa el
          <br />
          micrófono.
        </>
      }
      description="Toc Toc escucha cada golpe en tu dispositivo: el audio no se envía a ningún servidor. Apagamos la cancelación de eco y de ruido del navegador para oír el sonido tal cual es."
      actions={
        <>
          <Button onClick={onStart} disabled={status === "requesting"} arrow>
            {status === "requesting" ? "Esperando permiso…" : isError ? "Reintentar" : "Activar micrófono"}
          </Button>
          {onFileMode && (
            <Button variant={isError ? "secondary" : "ghost"} size="md" onClick={onFileMode}>
              Seguir sin micrófono (subir grabaciones)
            </Button>
          )}
        </>
      }
    >
      <ul className="grid grid-cols-3 border-y border-line">
        {[
          ["Eco", "apagado"],
          ["Supresión de ruido", "apagada"],
          ["Ganancia automática", "apagada"],
        ].map(([k, v], i) => (
          <li key={k} className={`py-4 ${i > 0 ? "border-l border-line pl-4" : ""}`}>
            <Readout label={k} value={v} tone="muted" className="[&>span:last-child]:text-sm" />
          </li>
        ))}
      </ul>
      {isError && (
        <div role="alert" className="border-l-2 border-bad bg-bad/[0.07] px-4 py-3 text-sm">
          <p className="eyebrow mb-1 !text-bad">Sin acceso al micrófono</p>
          {MIC_MESSAGES[status]}
          <p className="mt-2 text-muted">
            Para diagnosticar el micrófono sin crear una inspección, abre la{" "}
            <Link href="/captura" className="text-fg underline underline-offset-4">
              prueba de captura
            </Link>
            .
          </p>
        </div>
      )}
    </StepShell>
  );
}

export interface NoiseResult {
  rms: number;
  db: number;
  high: boolean;
}

export function NoiseCheck({
  engine,
  onDone,
  index,
}: {
  engine: AudioEngine;
  onDone: (noise: NoiseResult) => void;
  index?: string;
}) {
  const [state, setState] = useState<"idle" | "measuring" | "done">("idle");
  const [result, setResult] = useState<NoiseResult | null>(null);
  const [left, setLeft] = useState<number>(AUDIO_CONFIG.noiseMeasureMs);

  useEffect(() => {
    if (state !== "measuring") return;
    const t0 = performance.now();
    const id = setInterval(() => setLeft(Math.max(0, AUDIO_CONFIG.noiseMeasureMs - (performance.now() - t0))), 100);
    return () => clearInterval(id);
  }, [state]);

  const measure = async () => {
    setLeft(AUDIO_CONFIG.noiseMeasureMs);
    setState("measuring");
    const samples = await engine.record(AUDIO_CONFIG.noiseMeasureMs);
    const r = summarizeNoise(samples);
    setResult(r);
    setState("done");
    if (!r.high) onDone(r);
  };

  return (
    <StepShell
      index={index}
      label="Ruido de fondo"
      title={
        <>
          Dos segundos
          <br />
          de silencio.
        </>
      }
      description="Medimos el ruido del ambiente para separar los golpes del resto. No golpees ni hables durante la medición."
      actions={
        <>
          <Button onClick={measure} disabled={state === "measuring"} arrow={state !== "measuring"}>
            {state === "measuring" ? `Midiendo… ${(left / 1000).toFixed(1)} s` : state === "done" ? "Repetir medición" : "Medir ruido"}
          </Button>
          {result?.high && (
            <Button variant="ghost" size="md" onClick={() => onDone(result)}>
              Continuar de todos modos (menos confiable)
            </Button>
          )}
        </>
      }
    >
      <LiveRipples
        analyser={engine.analyser}
        bottomLeft={<Readout label="Límite" value={AUDIO_CONFIG.noiseHighDb} unit="dBFS" tone="muted" className="[&>span:last-child]:text-sm" />}
        bottomRight={
          result ? (
            <Readout
              label="Medido"
              value={result.db.toFixed(0)}
              unit="dBFS"
              tone={result.high ? "warn" : "ok"}
              className="items-end [&>span:last-child]:text-sm"
            />
          ) : undefined
        }
      />
      {result?.high && (
        <div role="alert" className="border-l-2 border-warn bg-warn/[0.06] px-4 py-3 text-sm">
          <p className="eyebrow mb-1 !text-warn">Ambiente ruidoso</p>
          Se midieron {result.db.toFixed(0)} dBFS (el límite es {AUDIO_CONFIG.noiseHighDb}). Busca un momento sin taladros
          ni conversaciones cerca y repite la medición.
        </div>
      )}
    </StepShell>
  );
}
