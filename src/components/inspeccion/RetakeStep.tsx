"use client";
/**
 * Golpeo dirigido: lo que pide el asistente (o la persona desde el detalle).
 *  - "centro": 3 golpes que reemplazan la medición de la loseta.
 *  - "esquinas": 3 golpes en cada esquina, guardados aparte del centro.
 * Al terminar se vuelve al reporte para reevaluar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useHitListener } from "@/hooks/useAudioEngine";
import { useWakeLock } from "@/hooks/useWakeLock";
import type { AudioEngine } from "@/lib/audio/engine";
import type { DetectedHit } from "@/lib/audio/onset";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { calibrationOf, measureTile } from "@/lib/audio/measure";
import { buzz } from "@/lib/haptics";
import { CORNER_LABELS, CORNERS, type CornerCheck, type Inspection } from "@/lib/types";
import { LevelMeter } from "@/components/audio/LevelMeter";
import { AudioUpload } from "@/components/audio/AudioUpload";
import { StepShell } from "@/components/ui/StepShell";
import { Button, ButtonLink } from "@/components/ui/Button";
import { HitDots, RejectNotice } from "./HitDots";
import { SilenceHint } from "./SilenceHint";
import { VERDICT_UI, VerdictIcon } from "./verdict";

interface Props {
  inspection: Inspection;
  tileId: string;
  points: "centro" | "esquinas";
  engine: AudioEngine | null;
  noiseRms: number | null;
  onChange: (insp: Inspection) => void;
  onScan: () => void;
}

type Point = CornerCheck["points"][number];

export function RetakeStep({ inspection, tileId, points, engine, noiseRms, onChange, onScan }: Props) {
  const cal = useMemo(() => calibrationOf(inspection), [inspection]);
  const [hits, setHits] = useState<DetectedHit[]>([]);
  const [corners, setCorners] = useState<Point[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [done, setDone] = useState(false);
  const [paused, setPaused] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const target = AUDIO_CONFIG.hitsPerTile;
  const pos = CORNERS[Math.min(corners.length, CORNERS.length - 1)];
  useWakeLock(!done);
  useEffect(() => () => void (timer.current && clearTimeout(timer.current)), []);

  const state = useRef({ hits, corners, inspection });
  useEffect(() => {
    state.current = { hits, corners, inspection };
  }, [hits, corners, inspection]);

  const complete = useCallback(
    (collected: DetectedHit[], source: "microfono" | "archivo") => {
      const { corners: sofar, inspection: insp } = state.current;
      if (!cal) return;
      const result = measureTile(cal, collected.slice(0, target), source);
      buzz([40, 60, 40]);
      setHits([]);
      const save = (patch: object) => onChange({ ...insp, tiles: insp.tiles.map((t) => (t.id === tileId ? { ...t, ...patch } : t)) });
      if (points === "centro") {
        save({ result, decision: undefined });
        setDone(true);
        return;
      }
      const next: Point[] = [
        ...sofar,
        { pos: CORNERS[sofar.length], verdict: result.verdict, distFirm: result.distFirm, ratio: result.ratio, reason: result.reason },
      ];
      setCorners(next);
      if (next.length === CORNERS.length) {
        save({ corners: { measuredAt: new Date().toISOString(), source, points: next } });
        setDone(true);
        return;
      }
      // Pausa para mover el teléfono a la siguiente esquina sin capturar ecos.
      setPaused(true);
      timer.current = setTimeout(() => setPaused(false), 1500);
    },
    [cal, onChange, points, target, tileId],
  );

  const add = useCallback(
    (list: DetectedHit[], source: "microfono" | "archivo") => {
      const ok = list.filter((h) => h.status === "ok");
      setRejected(ok.length ? null : (list[0]?.status ?? "debil"));
      if (!ok.length) return;
      const all = [...state.current.hits, ...ok];
      if (all.length >= target) complete(all, source);
      else {
        buzz();
        setHits(all);
      }
    },
    [complete, target],
  );
  const onHit = useCallback((h: DetectedHit) => add([h], "microfono"), [add]);
  useHitListener(engine, noiseRms, !done && !paused, onHit);

  const tile = inspection.tiles.find((t) => t.id === tileId)!;
  const where = points === "esquinas" ? `esquina de ${CORNER_LABELS[pos]}` : "centro";

  return (
    <StepShell
      label={`Golpeo dirigido · ${inspection.name}`}
      title={
        done ? (
          <>
            Listo.
            <br />
            Volvamos al reporte.
          </>
        ) : (
          <>
            Loseta <span className="text-accent">{tileId}</span>
          </>
        )
      }
      description={done ? `La medición quedó guardada.${inspection.assistant ? " En el reporte, toca «Reevaluar»." : ""}` : `Golpea ${target} veces en: ${where}.`}
      actions={
        <>
          <ButtonLink href={`/reporte?id=${inspection.id}&loseta=${tileId}`} variant={done ? "primary" : "secondary"}>
            {done ? "Ver resultado en el reporte" : "Volver al reporte"}
          </ButtonLink>
          <Button variant="ghost" size="md" onClick={onScan}>
            Seguir escaneando
          </Button>
        </>
      }
    >
      {points === "esquinas" && (
        <ol className="grid max-w-sm grid-cols-2 gap-2" aria-label="Esquinas de la loseta">
          {CORNERS.map((c, i) => {
            const m = done ? tile.corners?.points[i] : corners[i];
            const current = !done && i === corners.length;
            return (
              <li
                key={c}
                aria-current={current ? "step" : undefined}
                className={`flex min-h-24 flex-col justify-between border p-3 ${current ? "border-accent" : m ? VERDICT_UI[m.verdict].border : "border-line"}`}
              >
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{CORNER_LABELS[c]}</span>
                {m ? (
                  <span className={`flex items-center gap-1.5 text-sm ${VERDICT_UI[m.verdict].text}`}>
                    <VerdictIcon verdict={m.verdict} />
                    {VERDICT_UI[m.verdict].short}
                  </span>
                ) : (
                  <span className={`text-sm ${current ? "text-accent" : "text-dim"}`}>{current ? "Golpea aquí" : "Pendiente"}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      {done && points === "centro" && tile.result && <p className="text-[15px]">{tile.result.reason}</p>}
      {!done && (
        <>
          <HitDots count={hits.length} target={target} label={paused ? "Mueve el teléfono a la siguiente esquina…" : `Golpes · ${where}`} />
          <RejectNotice status={rejected} />
          {engine && <LevelMeter analyser={engine.analyser} />}
          {engine && !paused && !rejected && <SilenceHint key={`${corners.length}-${hits.length}`} />}
          <AudioUpload onHits={(l) => add(l, "archivo")} label={`${engine ? "O subir" : "Subir"} audio (${target} golpes · ${where})`} />
        </>
      )}
    </StepShell>
  );
}
