"use client";
/**
 * Escaneo: se selecciona una loseta, se dan 3 golpes, se muestra el resultado
 * y se avanza sola a la siguiente loseta sin medir (recorrido en zigzag).
 *
 *  - Si sale "dudoso", se pide repetir esa loseta UNA vez antes de avanzar.
 *  - Modo "No aplica" para losetas que no se pueden golpear.
 *  - Deshacer la última loseta medida.
 *  - Funciona con micrófono o subiendo audio (modo archivo).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHitListener } from "@/hooks/useAudioEngine";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { AudioEngine } from "@/lib/audio/engine";
import type { DetectedHit } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import type { Verdict } from "@/lib/audio/classify";
import { calibrationOf, measureTile } from "@/lib/audio/measure";
import { buzz } from "@/lib/haptics";
import { nextPendingTile, type Inspection, type Tile } from "@/lib/types";
import { LiveRipples, type PulseTone } from "@/components/audio/LiveRipples";
import { LevelMeter } from "@/components/audio/LevelMeter";
import { AudioUpload } from "@/components/audio/AudioUpload";
import { StepShell } from "@/components/ui/StepShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Panel, Readout } from "@/components/ui/kit";
import { TileGrid } from "./TileGrid";
import { CONFIDENCE_LABEL, Legend, VerdictBadge } from "./verdict";
import { HitDots, RejectNotice } from "./HitDots";
import { PostureTip } from "./PostureTip";
import { SilenceHint } from "./SilenceHint";

interface Props {
  inspection: Inspection;
  engine: AudioEngine | null;
  noiseRms: number | null;
  onChange: (insp: Inspection) => void;
  onRecalibrate: () => void;
  /** Loseta a seleccionar al entrar (p. ej. "Repetir" desde el reporte). */
  initialTile?: string | null;
  index?: string;
}

/** Pausa tras completar una loseta para no capturar el eco y dar tiempo a leer. */
const PAUSE_MS = 1400;
const TONE: Record<Verdict, PulseTone> = { similar: "ok", dudoso: "warn", distinto: "bad" };
const BUZZ: Record<Verdict, number | number[]> = { similar: 40, dudoso: [40, 80, 40], distinto: [90, 60, 90] };

export function ScanStep({ inspection, engine, noiseRms, onChange, onRecalibrate, initialTile, index }: Props) {
  const cal = useMemo(() => calibrationOf(inspection), [inspection]);
  const [selectedId, setSelectedId] = useState<string | null>(
    () =>
      (initialTile && inspection.tiles.some((t) => t.id === initialTile) ? initialTile : null) ??
      nextPendingTile(inspection.tiles, null)?.id ??
      inspection.tiles[0]?.id ??
      null,
  );
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [paused, setPaused] = useState(false);
  const [lastId, setLastId] = useState<string | null>(null);
  const [pulse, setPulse] = useState(0);
  const [tone, setTone] = useState<PulseTone>("accent");
  const [naMode, setNaMode] = useState(false);
  /** Loseta en la que ya se pidió repetir por "dudoso" (solo se pide una vez). */
  const [retried, setRetried] = useState<string | null>(null);
  const [retryAsk, setRetryAsk] = useState<string | null>(null);
  /** Estado previo de la última loseta medida, para poder deshacer. */
  const [undo, setUndo] = useState<{ tile: Tile; selected: string | null } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const target = AUDIO_CONFIG.hitsPerTile;
  useWakeLock(true);

  // Estado más reciente para el callback del micrófono.
  const state = useRef({ inspection, selectedId, hits, retried });
  useEffect(() => {
    state.current = { inspection, selectedId, hits, retried };
  }, [inspection, selectedId, hits, retried]);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const select = (id: string) => {
    if (timer.current) clearTimeout(timer.current);
    setPaused(false);
    setSelectedId(id);
    setHits([]);
    setRejected(null);
    setRetryAsk(null);
  };

  /** Con 3 golpes válidos: medir, guardar y decidir si repetir o avanzar. */
  const completeTile = useCallback(
    (collected: DetectedHit[], source: "microfono" | "archivo") => {
      const { inspection: insp, selectedId: sel, retried: alreadyRetried } = state.current;
      if (!sel || !cal) return;
      const result = measureTile(cal, collected.slice(0, target), source);
      const prev = insp.tiles.find((t) => t.id === sel)!;
      const tiles = insp.tiles.map((t) => (t.id === sel ? { ...t, result, decision: undefined, excluded: false } : t));
      onChange({ ...insp, tiles });
      setUndo({ tile: prev, selected: sel });
      buzz(BUZZ[result.verdict]);
      setTone(TONE[result.verdict]);
      setPulse((p) => p + 1);
      setHits([]);
      setLastId(sel);
      setPaused(true);
      const askRetry = result.verdict === "dudoso" && alreadyRetried !== sel;
      timer.current = setTimeout(() => {
        if (askRetry) {
          // Dudoso por primera vez: quedarse en la misma loseta y pedir repetir.
          setRetried(sel);
          setRetryAsk(sel);
        } else {
          setRetryAsk(null);
          setSelectedId(nextPendingTile(tiles, sel)?.id ?? null);
        }
        setPaused(false);
      }, PAUSE_MS);
    },
    [cal, onChange, target],
  );

  const onHit = useCallback(
    (h: DetectedHit) => {
      if (h.status !== "ok") {
        setTone("warn");
        setPulse((p) => p + 1);
        setRejected(h.status);
        return;
      }
      setRejected(null);
      const collected = [...state.current.hits, h];
      if (collected.length < target) {
        buzz();
        setTone("accent");
        setPulse((p) => p + 1);
        setHits(collected);
        return;
      }
      completeTile(collected, "microfono");
    },
    [completeTile, target],
  );
  useHitListener(engine, noiseRms, !paused && !!selectedId && !naMode, onHit);

  const onUpload = (list: DetectedHit[]) => {
    const ok = list.filter((h) => h.status === "ok");
    if (ok.length >= target) completeTile(ok, "archivo");
    else setRejected(list.find((h) => h.status !== "ok")?.status ?? "debil");
  };

  const toggleExcluded = (t: Tile) => {
    if (!t.excluded && t.result && !window.confirm(`${t.id} ya está medida. Si la marcas «no aplica», esa medición se borra. ¿Seguir?`))
      return;
    const tiles = inspection.tiles.map((x) =>
      x.id === t.id ? { ...x, excluded: !x.excluded, result: x.excluded ? x.result : undefined, decision: undefined } : x,
    );
    onChange({ ...inspection, tiles });
  };

  const doUndo = () => {
    if (!undo) return;
    if (timer.current) clearTimeout(timer.current);
    onChange({ ...inspection, tiles: inspection.tiles.map((t) => (t.id === undo.tile.id ? undo.tile : t)) });
    setSelectedId(undo.tile.id);
    setLastId(null);
    setHits([]);
    setPaused(false);
    setRetryAsk(null);
    setUndo(null);
  };

  const active = inspection.tiles.filter((t) => !t.excluded);
  const measured = active.filter((t) => t.result).length;
  const total = active.length;
  const flagged = active.filter((t) => t.result?.verdict === "distinto").length;
  const last = inspection.tiles.find((t) => t.id === lastId);
  const done = measured === total && total > 0;

  return (
    <StepShell
      index={index}
      label={`Escaneo · ${inspection.name}`}
      title={
        naMode ? (
          <>
            Marca lo que
            <br />
            no aplica.
          </>
        ) : done ? (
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
        naMode
          ? "Toca las losetas que no se pueden golpear (bajo un mueble, el inodoro o un desagüe). Se excluyen del recorrido y del reporte."
          : done
            ? "Revisa los hallazgos en el reporte, o toca una loseta para medirla de nuevo."
            : `Golpea ${target} veces en el centro de la loseta marcada. El recorrido sigue en zigzag; toca otra loseta para cambiar.`
      }
      actions={
        naMode ? (
          <Button onClick={() => setNaMode(false)} arrow>
            Listo, volver a escanear
          </Button>
        ) : (
          <ButtonLink href="/reporte" variant={done ? "primary" : "secondary"}>
            {done ? "Ver reporte" : "Terminar y ver reporte"}
          </ButtonLink>
        )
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
          {/* Lo inmediato va arriba: resultado recién medido, aviso de repetir o el contador. */}
          {!naMode &&
            (paused && last?.result ? (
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
              <>
                {retryAsk && retryAsk === selectedId && (
                  <p role="status" className="border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm">
                    <span className="eyebrow mr-2 !text-warn">Dudoso</span>
                    Repite los {target} golpes en {retryAsk} para confirmar. Si vuelve a salir dudoso, se acepta y se avanza.
                  </p>
                )}
                {selectedId && <HitDots count={hits.length} target={target} label={`Golpes en ${selectedId}`} />}
              </>
            ))}
          {!naMode && <RejectNotice status={rejected} />}
          {engine && !naMode && !paused && selectedId && !rejected && <SilenceHint key={`${selectedId}-${hits.length}-${pulse}`} />}
          {engine && <LevelMeter analyser={engine.analyser} className="md:hidden" />}
          <TileGrid
            tiles={inspection.tiles}
            cols={inspection.cols}
            selectedId={naMode ? null : selectedId}
            onSelect={(t) => (naMode ? toggleExcluded(t) : t.excluded ? undefined : select(t.id))}
            maxTile={112}
          />
          <Legend withExcluded />
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <button
              type="button"
              onClick={() => setNaMode((v) => !v)}
              aria-pressed={naMode}
              className={`eyebrow py-1.5 hover:!text-fg ${naMode ? "!text-accent" : ""}`}
            >
              {naMode ? "● Marcando «no aplica»" : "Marcar «no aplica»"}
            </button>
            {undo && !naMode && (
              <button type="button" onClick={doUndo} className="eyebrow py-1.5 hover:!text-fg">
                ← Deshacer {undo.tile.id}
              </button>
            )}
          </div>
        </div>
        <div className="hidden flex-col gap-4 md:flex">
          {engine ? (
            <LiveRipples analyser={engine.analyser} pulse={pulse} pulseTone={tone} size={260} showTrace={false} />
          ) : (
            <p className="text-sm text-muted">Modo archivo: sube una grabación con {target} golpes por loseta.</p>
          )}
          <PostureTip compact />
        </div>
      </div>

      {!naMode && selectedId && (
        <AudioUpload
          onHits={onUpload}
          label={engine ? `O subir audio para ${selectedId}` : `Subir audio de ${selectedId} (${target} golpes)`}
        />
      )}

      {!paused && !naMode && last?.result && (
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
