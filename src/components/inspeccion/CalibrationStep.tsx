"use client";
/**
 * Calibración: la persona golpea una loseta que sabe que está firme (y,
 * opcionalmente, una que sabe que está hueca). Esos golpes son la referencia
 * contra la que se compara todo lo demás.
 *
 * Control de calidad: cada golpe se compara con los demás. Un golpe atípico
 * (mal dado) se descarta solo y se muestra cuál fue, para no inflar la variación.
 */
import { useCallback, useMemo, useState } from "react";
import { useHitListener } from "@/hooks/useAudioEngine";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { AudioEngine } from "@/lib/audio/engine";
import type { DetectedHit } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { extractFeatures } from "@/lib/audio/features";
import { referenceQuality } from "@/lib/audio/classify";
import { buzz } from "@/lib/haptics";
import { LiveRipples } from "@/components/audio/LiveRipples";
import { Waveform } from "@/components/audio/Waveform";
import { AudioUpload } from "@/components/audio/AudioUpload";
import { StepShell } from "@/components/ui/StepShell";
import { Panel, Readout } from "@/components/ui/kit";
import { Button } from "@/components/ui/Button";
import { RejectNotice } from "./HitDots";
import { PostureTip } from "./PostureTip";
import { SilenceHint } from "./SilenceHint";

interface Props {
  kind: "firme" | "hueca";
  /** null en modo archivo (sin micrófono). */
  engine: AudioEngine | null;
  noiseRms: number | null;
  /** Recibe solo los golpes válidos y no atípicos. */
  onDone: (hits: DetectedHit[]) => void;
  onSkip?: () => void;
  /** «No sé cuál está firme»: abre la referencia asistida. */
  onAssist?: () => void;
  index?: string;
}

const LEVEL_TEXT = {
  buena: "Referencia consistente",
  aceptable: "Referencia aceptable",
  irregular: "Referencia irregular: los golpes varían mucho",
};

export function CalibrationStep({ kind, engine, noiseRms, onDone, onSkip, onAssist, index }: Props) {
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [pulse, setPulse] = useState(0);
  const [askSkip, setAskSkip] = useState(false);
  const target = AUDIO_CONFIG.minReferenceHits;
  useWakeLock(true);

  const addHits = useCallback((list: DetectedHit[]) => {
    const ok = list.filter((h) => h.status === "ok");
    const bad = list.find((h) => h.status !== "ok");
    setPulse((p) => p + 1);
    setRejected(bad && ok.length === 0 ? bad.status : null);
    if (ok.length) {
      buzz();
      setHits((prev) => [...prev, ...ok]);
    }
  }, []);
  const onHit = useCallback((h: DetectedHit) => addHits([h]), [addHits]);
  useHitListener(engine, noiseRms, !!engine, onHit);

  const features = useMemo(() => hits.map((h) => extractFeatures(h.samples, h.sampleRate)), [hits]);
  const quality = useMemo(() => referenceQuality(features), [features]);
  const valid = hits.filter((_, i) => !quality.outliers.includes(i));
  const ready = valid.length >= target;
  const last = hits.length - 1;
  const lastF = features[last];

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
          ? `Elige una loseta que sepas bien adherida y golpéala ${target} veces en el centro.`
          : `Si conoces una loseta que suena a "tambor", golpéala ${target} veces. Mejora mucho la comparación. Si no tienes una, omite este paso.`
      }
      actions={
        <>
          <Button disabled={!ready} onClick={() => onDone(valid)} arrow={ready}>
            {ready ? "Usar como referencia" : `Faltan ${target - valid.length} golpes válidos`}
          </Button>
          <div className="flex items-center justify-between gap-4 px-1">
            <button
              type="button"
              disabled={hits.length === 0}
              onClick={() => setHits((h) => h.slice(0, -1))}
              className="eyebrow py-2 hover:!text-fg disabled:opacity-35"
            >
              ← Deshacer último
            </button>
            {onSkip && (
              <button type="button" onClick={askSkip ? onSkip : () => setAskSkip(true)} className="eyebrow py-2 hover:!text-fg">
                {askSkip ? "Omitir igual →" : "Omitir paso →"}
              </button>
            )}
          </div>
          {askSkip && (
            <p role="alert" className="border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm">
              Sin una loseta hueca de ejemplo, Toc Toc solo sabe decir si algo suena distinto a la firme: habrá menos
              certeza y no podrá decir si suena a hueco. Toca «Omitir igual» para seguir.
            </p>
          )}
        </>
      }
    >
      {kind === "firme" && <PostureTip />}
      {onAssist && (
        <button type="button" onClick={onAssist} className="self-start border border-line-strong px-3 py-2.5 text-sm hover:border-fg/50">
          No sé cuál está firme →
        </button>
      )}
      {engine ? (
        <LiveRipples analyser={engine.analyser} pulse={pulse} size={260} />
      ) : (
        <p className="border-l-2 border-line-strong pl-3 text-sm text-muted">
          Modo archivo: sube una grabación con los golpes de la loseta {kind}.
        </p>
      )}

      {/* Golpes registrados: los atípicos se marcan y no se usan. */}
      <div className="flex flex-col gap-2" aria-live="polite">
        <div className="flex items-baseline justify-between">
          <span className="eyebrow">Golpes válidos</span>
          <span className="tnum font-mono text-sm">
            <span className="text-fg">{String(valid.length).padStart(2, "0")}</span>
            <span className="text-dim"> / {String(target).padStart(2, "0")}</span>
          </span>
        </div>
        <div className="flex gap-1">
          {Array.from({ length: Math.max(target, hits.length) }, (_, i) => {
            const outlier = quality.outliers.includes(i);
            return (
              <span
                key={i}
                title={outlier ? `Golpe ${i + 1}: atípico, descartado` : undefined}
                className={`h-1.5 flex-1 ${i >= hits.length ? "bg-line-strong" : outlier ? "bg-warn" : "bg-accent"}`}
              />
            );
          })}
        </div>
        {hits.length >= 4 && (
          <p className={`text-sm ${quality.level === "irregular" ? "text-warn" : "text-muted"}`}>
            {LEVEL_TEXT[quality.level]}
            {quality.outliers.length > 0 &&
              ` · ${quality.outliers.length === 1 ? "el golpe" : "los golpes"} ${quality.outliers.map((i) => `#${i + 1}`).join(", ")} ${
                quality.outliers.length === 1 ? "sonó distinto y se descartó" : "sonaron distinto y se descartaron"
              }.`}
            {quality.level === "irregular" && " Revisa que golpeas igual y en el mismo punto."}
          </p>
        )}
      </div>
      <RejectNotice status={rejected} />
      {engine && !rejected && <SilenceHint key={`${hits.length}-${pulse}`} />}

      {lastF && (
        <Panel className="p-4">
          <p className="eyebrow mb-3">Último golpe · #{hits.length}</p>
          <Waveform samples={hits[last].samples} label="Forma de onda del último golpe" />
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Readout label="Dominante" value={lastF.dominantHz.toFixed(0)} unit="Hz" />
            <Readout label="Centroide" value={lastF.centroidHz.toFixed(0)} unit="Hz" />
            <Readout label="Decaimiento" value={lastF.decayMs.toFixed(1)} unit="ms" />
          </div>
        </Panel>
      )}
      <AudioUpload onHits={addHits} label={engine ? "O subir un audio con los golpes" : "Subir audio con los golpes"} />
    </StepShell>
  );
}
