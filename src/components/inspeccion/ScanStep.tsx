"use client";
/**
 * Escaneo: se selecciona una loseta, se dan 3 golpes, se muestra el resultado
 * y se avanza sola a la siguiente loseta sin medir.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHitListener } from "@/hooks/useAudioEngine";
import type { AudioEngine } from "@/lib/audio/engine";
import type { DetectedHit } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import type { Verdict } from "@/lib/audio/classify";
import { calibrationOf, measureTile } from "@/lib/audio/measure";
import type { Inspection, Tile } from "@/lib/types";
import { LiveRipples, type PulseTone } from "@/components/audio/LiveRipples";
import { StepShell } from "@/components/ui/StepShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Panel, Readout } from "@/components/ui/kit";
import { TileGrid } from "./TileGrid";
import { CONFIDENCE_LABEL, Legend, VerdictBadge } from "./verdict";
import { HitDots, RejectNotice } from "./HitDots";

interface Props {
  inspection: Inspection;
  engine: AudioEngine;
  noiseRms: number;
  onChange: (insp: Inspection) => void;
  onRecalibrate: () => void;
  index?: string;
}

/** Pausa tras completar una loseta para no capturar el eco y dar tiempo a leer. */
const PAUSE_MS = 1400;
const TONE: Record<Verdict, PulseTone> = { similar: "ok", dudoso: "warn", distinto: "bad" };

function nextPending(tiles: Tile[], afterIndex: number): Tile | null {
  for (let k = 1; k <= tiles.length; k++) {
    const t = tiles[(afterIndex + k) % tiles.length];
    if (!t.result) return t;
  }
  return null;
}

export function ScanStep({ inspection, engine, noiseRms, onChange, onRecalibrate, index }: Props) {
  const cal = useMemo(() => calibrationOf(inspection), [inspection]);
  const [selectedId, setSelectedId] = useState<string | null>(
    () => inspection.tiles.find((t) => !t.result)?.id ?? inspection.tiles[0]?.id ?? null,
  );
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [paused, setPaused] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  const [pulse, setPulse] = useState(0);
  const [tone, setTone] = useState<PulseTone>("accent");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const target = AUDIO_CONFIG.hitsPerTile;

  // Estado más reciente para el callback del micrófono.
  const state = useRef({ inspection, selectedId, hits });
  useEffect(() => {
    state.current = { inspection, selectedId, hits };
  }, [inspection, selectedId, hits]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const select = (id: string) => {
    if (timer.current) clearTimeout(timer.current);
    setPaused(false);
    setSelectedId(id);
    setHits([]);
    setRejected(null);
  };

  const onHit = useCallback(
    (h: DetectedHit) => {
      if (h.status !== "ok") {
        setTone("warn");
        setPulse((p) => p + 1);
        setRejected(h.status);
        return;
      }
      setRejected(null);
      const { inspection: insp, selectedId: sel, hits: prev } = state.current;
      if (!sel || !cal) return;
      const collected = [...prev, h];
      if (collected.length < target) {
        setTone("accent");
        setPulse((p) => p + 1);
        setHits(collected);
        return;
      }
      // Loseta completa: medir, guardar y avanzar.
      const result = measureTile(cal, collected.slice(0, target));
      const idx = insp.tiles.findIndex((t) => t.id === sel);
      const tiles = insp.tiles.map((t) => (t.id === sel ? { ...t, result, decision: undefined } : t));
      onChange({ ...insp, tiles });
      setTone(TONE[result.verdict]);
      setPulse((p) => p + 1);
      setHits([]);
      setLastId(sel);
      setPaused(true);
      timer.current = setTimeout(() => {
        const next = nextPending(tiles, idx);
        setSelectedId(next?.id ?? null);
        setPaused(false);
      }, PAUSE_MS);
    },
    [cal, onChange, target],
  );
  useHitListener(engine, noiseRms, !paused && !!selectedId, onHit);

  const measured = inspection.tiles.filter((t) => t.result).length;
  const total = inspection.tiles.length;
  const flagged = inspection.tiles.filter((t) => t.result?.verdict === "distinto").length;
  const last = inspection.tiles.find((t) => t.id === lastId);
  const done = measured === total;

  return (
    <StepShell
      index={index}
      label={`Escaneo · ${inspection.name}`}
      title={
        done ? (
          <>
            Piso
            <br />
            completo.
          </>
        ) : (
          <>
            Loseta <span className="text-accent">{selectedId ?? "—"}</span>
          </>
        )
      }
      description={
        done
          ? "Revisa los hallazgos en el reporte, o toca una loseta para medirla de nuevo."
          : `Golpea ${target} veces en el centro de la loseta marcada. Toca otra loseta del mapa para cambiar.`
      }
      actions={
        <ButtonLink href="/reporte" variant={done ? "primary" : "secondary"}>
          {done ? "Ver reporte" : "Terminar y ver reporte"}
        </ButtonLink>
      }
    >
      <div className="grid grid-cols-3 border-y border-line">
        <Readout label="Medidas" value={`${measured}/${total}`} className="py-3" />
        <Readout label="Para revisar" value={flagged} tone={flagged ? "bad" : "muted"} className="border-l border-line py-3 pl-4" />
        <Readout
          label="Referencia"
          value={inspection.hollow ? "firme+hueca" : "solo firme"}
          tone="muted"
          className="border-l border-line py-3 pl-4 [&>span:last-child]:text-sm"
        />
      </div>

      <div className="grid gap-8 md:grid-cols-[1fr_260px] md:items-start">
        <div className="flex flex-col gap-4">
          {/* Lo inmediato va arriba: resultado recién medido, o el contador de golpes. */}
          {paused && last?.result ? (
            <Panel className="p-4">
              <div aria-live="polite" className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="eyebrow">Loseta {last.id}</span>
                  <VerdictBadge verdict={last.result.verdict} size="sm" />
                </div>
                <p className="text-sm leading-relaxed">{last.result.reason}</p>
              </div>
            </Panel>
          ) : (
            selectedId && <HitDots count={hits.length} target={target} label={`Golpes en ${selectedId}`} />
          )}
          <RejectNotice status={rejected} />
          <TileGrid tiles={inspection.tiles} cols={inspection.cols} selectedId={selectedId} onSelect={(t) => select(t.id)} maxTile={112} />
          <Legend />
        </div>
        <LiveRipples analyser={engine.analyser} pulse={pulse} pulseTone={tone} size={260} showTrace={false} />
      </div>

      {!paused && last?.result && (
        <Panel className="p-4">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="eyebrow">Último resultado · loseta {last.id}</span>
              <VerdictBadge verdict={last.result.verdict} />
            </div>
            <p className="text-[15px] leading-relaxed">{last.result.reason}</p>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="eyebrow">{CONFIDENCE_LABEL[last.result.confidence]}</span>
              <div className="flex gap-2">
                <Button variant="secondary" size="md" onClick={() => select(last.id)}>
                  Repetir {last.id}
                </Button>
                <ButtonLink href={`/reporte?loseta=${last.id}`} variant="ghost" size="md">
                  Detalle
                </ButtonLink>
              </div>
            </div>
          </div>
        </Panel>
      )}

      <button onClick={onRecalibrate} className="eyebrow self-start underline-offset-4 hover:!text-fg hover:underline">
        Recalibrar referencias
      </button>
    </StepShell>
  );
}
