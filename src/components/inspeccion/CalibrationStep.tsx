"use client";
/**
 * Calibración: la persona golpea una loseta que sabe que está firme (y,
 * opcionalmente, una que sabe que está hueca). Esos golpes son la referencia
 * contra la que se compara todo lo demás.
 */
import { useCallback, useMemo, useState } from "react";
import { useHitListener } from "@/hooks/useAudioEngine";
import type { AudioEngine } from "@/lib/audio/engine";
import type { DetectedHit } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { extractFeatures } from "@/lib/audio/features";
import { LiveRipples } from "@/components/audio/LiveRipples";
import { Waveform } from "@/components/audio/Waveform";
import { StepShell } from "@/components/ui/StepShell";
import { Panel, Readout } from "@/components/ui/kit";
import { Button } from "@/components/ui/Button";
import { HitDots, RejectNotice } from "./HitDots";

interface Props {
  kind: "firme" | "hueca";
  engine: AudioEngine;
  noiseRms: number;
  onDone: (hits: DetectedHit[]) => void;
  onSkip?: () => void;
  index?: string;
}

export function CalibrationStep({ kind, engine, noiseRms, onDone, onSkip, index }: Props) {
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [pulse, setPulse] = useState(0);
  const target = AUDIO_CONFIG.minReferenceHits;

  const onHit = useCallback((h: DetectedHit) => {
    setPulse((p) => p + 1);
    if (h.status !== "ok") {
      setRejected(h.status);
      return;
    }
    setRejected(null);
    setHits((prev) => [...prev, h]);
  }, []);
  useHitListener(engine, noiseRms, true, onHit);

  const last = hits[hits.length - 1];
  const lastF = useMemo(() => (last ? extractFeatures(last.samples, last.sampleRate) : null), [last]);
  const ready = hits.length >= target;

  return (
    <StepShell
      index={index}
      label={kind === "firme" ? "Calibración · referencia firme" : "Calibración · referencia hueca (opcional)"}
      title={
        kind === "firme" ? (
          <>
            Así suena
            <br />
            una loseta firme.
          </>
        ) : (
          <>
            Y así suena
            <br />
            una hueca.
          </>
        )
      }
      description={
        kind === "firme"
          ? `Elige una loseta que sepas bien adherida y golpéala ${target} veces en el centro, siempre con la misma fuerza.`
          : `Si conoces una loseta que suena a "tambor", golpéala ${target} veces. Mejora mucho la comparación. Si no tienes una, omite este paso.`
      }
      actions={
        <>
          <Button disabled={!ready} onClick={() => onDone(hits)} arrow={ready}>
            {ready ? "Usar como referencia" : `Faltan ${target - hits.length} golpes`}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="md" disabled={hits.length === 0} onClick={() => setHits((h) => h.slice(0, -1))}>
              Deshacer último
            </Button>
            {onSkip ? (
              <Button variant="secondary" size="md" onClick={onSkip}>
                Omitir paso
              </Button>
            ) : (
              <span />
            )}
          </div>
        </>
      }
    >
      <LiveRipples analyser={engine.analyser} pulse={pulse} />
      <HitDots count={hits.length} target={target} />
      <RejectNotice status={rejected} />
      {last && lastF && (
        <Panel className="p-4">
          <p className="eyebrow mb-3">Último golpe · #{hits.length}</p>
          <Waveform samples={last.samples} label="Forma de onda del último golpe" />
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Readout label="Dominante" value={lastF.dominantHz.toFixed(0)} unit="Hz" />
            <Readout label="Centroide" value={lastF.centroidHz.toFixed(0)} unit="Hz" />
            <Readout label="Decaimiento" value={lastF.decayMs.toFixed(1)} unit="ms" />
          </div>
        </Panel>
      )}
    </StepShell>
  );
}
