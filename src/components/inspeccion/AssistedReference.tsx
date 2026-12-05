"use client";
/**
 * «No sé cuál está firme»: golpea varias losetas, la app agrupa las que suenan
 * parecido y la persona elige qué grupo usar como referencia.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHitListener } from "@/hooks/useAudioEngine";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { AudioEngine } from "@/lib/audio/engine";
import type { DetectedHit } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { driestGroup, groupBySound } from "@/lib/audio/assisted";
import { extractFeatures } from "@/lib/audio/features";
import { playCompact } from "@/lib/audio/play";
import { compactAudio } from "@/lib/audio/compact";
import { buzz } from "@/lib/haptics";
import { AudioUpload } from "@/components/audio/AudioUpload";
import { LevelMeter } from "@/components/audio/LevelMeter";
import { StepShell } from "@/components/ui/StepShell";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/kit";
import { HitDots, RejectNotice } from "./HitDots";

const MIN_TILES = 5;

interface Props {
  engine: AudioEngine | null;
  noiseRms: number | null;
  onDone: (hits: DetectedHit[]) => void;
  onBack: () => void;
}

export function AssistedReference({ engine, noiseRms, onDone, onBack }: Props) {
  const [tiles, setTiles] = useState<DetectedHit[][]>([]);
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [review, setReview] = useState(false);
  const target = AUDIO_CONFIG.hitsPerTile;
  useWakeLock(!review);

  const pending = useRef(hits);
  useEffect(() => {
    pending.current = hits;
  }, [hits]);

  const add = useCallback(
    (list: DetectedHit[]) => {
      const ok = list.filter((h) => h.status === "ok");
      setRejected(ok.length ? null : (list[0]?.status ?? "debil"));
      if (!ok.length) return;
      buzz();
      const all = [...pending.current, ...ok];
      if (all.length < target) {
        pending.current = all;
        setHits(all);
        return;
      }
      pending.current = [];
      setHits([]);
      setTiles((t) => [...t, all.slice(0, target)]);
    },
    [target],
  );
  const onHit = useCallback((h: DetectedHit) => add([h]), [add]);
  useHitListener(engine, noiseRms, !review, onHit);

  const groups = useMemo(
    () => (review ? groupBySound(tiles.map((t) => t.map((h) => extractFeatures(h.samples, h.sampleRate)))) : []),
    [review, tiles],
  );
  const dry = groups.length ? driestGroup(groups) : 0;

  return (
    <StepShell
      label="Calibración · referencia asistida"
      title={
        review ? (
          <>
            ¿Cuál suena
            <br />a firme?
          </>
        ) : (
          <>
            Golpea varias
            <br />
            losetas distintas.
          </>
        )
      }
      description={
        review
          ? "La app agrupó las que suenan parecido. Escúchalas y decide tú: si casi todo el piso está mal pegado, el grupo más grande puede ser el hueco."
          : `Da ${target} golpes en cada una, en al menos ${MIN_TILES} losetas repartidas por el área. Llevas ${tiles.length}.`
      }
      actions={
        <>
          {!review && (
            <Button disabled={tiles.length < MIN_TILES} onClick={() => setReview(true)} arrow={tiles.length >= MIN_TILES}>
              {tiles.length >= MIN_TILES ? "Agrupar por sonido" : `Faltan ${MIN_TILES - tiles.length} losetas`}
            </Button>
          )}
          {review && (
            <Button variant="secondary" onClick={() => setReview(false)}>
              Golpear más losetas
            </Button>
          )}
          <button type="button" onClick={onBack} className="eyebrow py-2 hover:!text-fg">
            ← Ya sé cuál está firme
          </button>
        </>
      }
    >
      {!review && (
        <>
          <HitDots count={hits.length} target={target} label={`Loseta ${tiles.length + 1}`} />
          <RejectNotice status={rejected} />
          {engine && <LevelMeter analyser={engine.analyser} />}
          <AudioUpload onHits={add} label={`${engine ? "O subir" : "Subir"} audio de la loseta ${tiles.length + 1}`} />
        </>
      )}
      {review &&
        groups.map((g, i) => {
          const chosen = g.members.flatMap((m) => tiles[m]);
          const usable = chosen.length >= AUDIO_CONFIG.minReferenceHits;
          const first = chosen[0];
          return (
            <Panel key={i} className="flex flex-col gap-3 p-4">
              <p className="eyebrow">
                Grupo {i + 1} · {g.members.length} {g.members.length === 1 ? "loseta" : "losetas"}: {g.members.map((m) => `n.º ${m + 1}`).join(", ")}
              </p>
              <p className="text-sm">
                Suena en {g.dominantHz.toFixed(0)} Hz y se apaga en {g.decayMs.toFixed(0)} ms.
                {i === dry && groups.length > 1 ? " Es el más seco: suele ser el bien pegado." : ""}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="md" onClick={() => playCompact(compactAudio(first.samples, first.sampleRate))}>
                  Escuchar
                </Button>
                <Button size="md" variant={i === dry ? "primary" : "secondary"} disabled={!usable} onClick={() => onDone(chosen)}>
                  {usable ? "Usar como firme" : "Muy pocas para usar"}
                </Button>
              </div>
            </Panel>
          );
        })}
    </StepShell>
  );
}
