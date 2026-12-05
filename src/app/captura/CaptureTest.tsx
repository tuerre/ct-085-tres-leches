"use client";
/**
 * Prueba de captura: verifica en el celular que los golpes se detectan,
 * que se rechazan los saturados o débiles y que el recorte se ve bien.
 */
import { useCallback, useState } from "react";
import { useAudioEngine, useHitListener } from "@/hooks/useAudioEngine";
import { MicPermission, NoiseCheck, type NoiseResult } from "@/components/audio/MicSetup";
import { LiveRipples } from "@/components/audio/LiveRipples";
import { Waveform } from "@/components/audio/Waveform";
import { StepShell } from "@/components/ui/StepShell";
import { Button } from "@/components/ui/Button";
import { Readout } from "@/components/ui/kit";
import type { DetectedHit } from "@/lib/audio/onset";

const STATUS_TEXT: Record<DetectedHit["status"], string> = {
  ok: "Válido",
  saturado: "Saturado · golpea más suave",
  debil: "Débil · golpea más firme",
  ruido: "Mucha bulla",
  no_golpe: "Ignorado · no sonó a golpe",
};

export function CaptureTest() {
  const { status, engine, start } = useAudioEngine();
  const [noise, setNoise] = useState<NoiseResult | null>(null);
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [count, setCount] = useState(0);

  const onHit = useCallback((hit: DetectedHit) => {
    setHits((h) => [hit, ...h].slice(0, 12));
    setCount((c) => c + 1);
  }, []);
  useHitListener(engine, noise?.rms ?? null, !!noise, onHit);

  if (!engine) return <MicPermission status={status} onStart={start} />;
  if (!noise) return <NoiseCheck engine={engine} onDone={setNoise} />;

  const last = hits[0];
  return (
    <StepShell
      label="Prueba de captura"
      title={
        <>
          Toca.
          <br />
          Escuchamos.
        </>
      }
      description="Golpea una loseta con la varilla y mira cómo se detecta y recorta cada golpe."
      actions={
        hits.length > 0 ? (
          <Button variant="secondary" size="md" onClick={() => setHits([])}>
            Limpiar lista
          </Button>
        ) : undefined
      }
    >
      <LiveRipples
        analyser={engine.analyser}
        pulse={count}
        pulseTone={last && last.status !== "ok" ? "warn" : "accent"}
        bottomLeft={<Readout label="Golpes" value={String(count).padStart(2, "0")} className="[&>span:last-child]:text-sm" />}
        bottomRight={<Readout label="Ruido" value={noise.db.toFixed(0)} unit="dBFS" tone="muted" className="items-end [&>span:last-child]:text-sm" />}
      />
      <ol className="flex flex-col border-t border-line" aria-live="polite">
        {hits.map((h, i) => (
          <li key={h.time} className="grid grid-cols-[3rem_1fr] gap-3 border-b border-line py-4">
            <span className="tnum font-mono text-xs text-dim">#{String(count - i).padStart(2, "0")}</span>
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className={`eyebrow ${h.status === "ok" ? "!text-ok" : "!text-warn"}`}>{STATUS_TEXT[h.status]}</span>
                <span className="tnum font-mono text-[11px] text-muted">
                  pico {(20 * Math.log10(h.peak)).toFixed(1)} dB · SNR {h.snrDb.toFixed(0)} dB
                </span>
              </div>
              <Waveform samples={h.samples} height={56} />
            </div>
          </li>
        ))}
      </ol>
    </StepShell>
  );
}
