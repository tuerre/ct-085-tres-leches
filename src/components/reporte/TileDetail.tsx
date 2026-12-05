"use client";
/**
 * Detalle de una loseta: de dónde sale el resultado y cómo verificarlo.
 *  - Escuchar la loseta y las referencias (el oído de la persona manda).
 *  - Forma de onda y espectro superpuestos con la referencia.
 *  - Valores medidos frente a la media ± desviación de la referencia firme.
 *  - Veredicto de cada golpe.
 *  - Decisión de la persona (confirmar / descartar) y notas.
 */
import { useMemo } from "react";
import { GROUP_LABELS, type Group } from "@/lib/audio/classify";
import { expandAudio } from "@/lib/audio/compact";
import type { HitFeatures } from "@/lib/audio/features";
import { playCompact } from "@/lib/audio/play";
import { CORNER_LABELS, type CompactAudio, type Inspection, type Tile, type UserDecision } from "@/lib/types";
import { Waveform } from "@/components/audio/Waveform";
import { Button, ButtonLink } from "@/components/ui/Button";
import { demoRetake } from "@/lib/demo";
import { Panel } from "@/components/ui/kit";
import { CONFIDENCE_LABEL, VERDICT_UI, VerdictBadge, VerdictIcon } from "@/components/inspeccion/verdict";
import { SpectrumCompare } from "./SpectrumCompare";

interface Props {
  inspection: Inspection;
  tile: Tile;
  onChange: (tile: Tile) => void;
  onClose: () => void;
}

const SOURCE: Record<string, string> = { microfono: "micrófono", archivo: "archivo subido", demo: "datos de prueba" };

/** Fila de la tabla: cómo leer cada característica de HitFeatures. */
const ROWS: Array<{ group: Group; unit: string; get?: (f: HitFeatures) => number; fmt?: (v: number) => string }> = [
  { group: "logDominant", unit: "Hz", get: (f) => f.dominantHz, fmt: (v) => v.toFixed(0) },
  { group: "logCentroid", unit: "Hz", get: (f) => f.centroidHz, fmt: (v) => v.toFixed(0) },
  { group: "lowBandRatio", unit: "%", get: (f) => f.lowBandRatio * 100, fmt: (v) => v.toFixed(0) },
  { group: "logDecay", unit: "ms", get: (f) => f.decayMs, fmt: (v) => v.toFixed(1) },
  { group: "mfcc", unit: "" },
];

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

export function TileDetail({ inspection, tile, onChange, onClose }: Props) {
  const r = tile.result;
  const tileAudio = r?.audio;
  const firmAudio = inspection.firm?.audio;
  const tileWave = useMemo(() => (tileAudio ? expandAudio(tileAudio) : null), [tileAudio]);
  const firmWave = useMemo(() => (firmAudio ? expandAudio(firmAudio) : null), [firmAudio]);

  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-baseline gap-3">
        <span className="font-mono text-4xl tracking-tight">{tile.id}</span>
        <span className="eyebrow">Detalle de loseta</span>
      </div>
      <button type="button" onClick={onClose} className="eyebrow py-1.5 hover:!text-fg" aria-label="Cerrar detalle">
        Cerrar ✕
      </button>
    </div>
  );

  if (tile.excluded || !r)
    return (
      <Panel className="flex flex-col gap-3 p-5">
        {header}
        <p className="text-sm text-muted">
          {tile.excluded ? "Marcada como «no aplica»: no se golpeó y no cuenta en el reporte." : "Esta loseta aún no se midió."}
        </p>
        {!inspection.isDemo && (
          <ButtonLink href={`/inspeccion?id=${inspection.id}&loseta=${tile.id}`} variant="secondary" size="md">
            Medir {tile.id}
          </ButtonLink>
        )}
      </Panel>
    );

  const med = r.hits[r.medianIndex] ?? r.hits[0];
  const firmHits = inspection.firm?.hits ?? [];
  const hollowHits = inspection.hollow?.hits ?? [];
  const setDecision = (d: UserDecision) => onChange({ ...tile, decision: tile.decision === d ? undefined : d });

  return (
    <Panel className="flex flex-col gap-6 p-5">
      {header}

      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <VerdictBadge verdict={r.verdict} />
          <span className="eyebrow">{CONFIDENCE_LABEL[r.confidence]}</span>
          <span className="eyebrow">Fuente: {SOURCE[r.source] ?? r.source}</span>
        </div>
        <p className="text-[15px] leading-relaxed">{r.reason}</p>
        <p className="tnum font-mono text-[11px] text-muted">
          {r.usedHollow
            ? `Comparada con firme y hueca · cercanía a la hueca ${((r.ratio ?? 0) * 100).toFixed(0)}% (≤40% similar, ≥60% distinto)`
            : `Comparada solo con la firme · distancia ${r.distFirm.toFixed(2)} (≤2 similar, ≥3,5 distinto)`}
        </p>
      </div>

      {/* Escuchar: la comparación de oído es la verificación más directa. */}
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Escuchar</p>
        <div className="flex flex-wrap gap-2">
          <PlayButton audio={r.audio} label={`Loseta ${tile.id}`} accent />
          <PlayButton audio={inspection.firm?.audio} label="Referencia firme" />
          {inspection.hollow && <PlayButton audio={inspection.hollow.audio} label="Referencia hueca" />}
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {tileWave && (
          <figure className="flex flex-col gap-2">
            <p className="eyebrow">Forma de onda</p>
            <Waveform samples={tileWave} reference={firmWave ?? undefined} height={96} label={`Forma de onda de ${tile.id} sobre la referencia firme`} />
            <figcaption className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
              Cian: loseta · gris: referencia firme · 250 ms, normalizadas al pico
            </figcaption>
          </figure>
        )}
        {r.spectrum && (
          <div className="flex flex-col gap-2">
            <p className="eyebrow">Espectro</p>
            <SpectrumCompare tile={r.spectrum} firm={inspection.firm?.spectrum} hollow={inspection.hollow?.spectrum} />
          </div>
        )}
      </div>

      {/* Valores medidos frente a la referencia. */}
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Valores del golpe mediano</p>
        <div className="-mx-1 overflow-x-auto px-1">
          <table className="w-full min-w-[480px] border-collapse text-sm">
            <thead>
              <tr className="text-left font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                <th className="border-b border-line py-2 pr-3 font-normal">Característica</th>
                <th className="border-b border-line py-2 pr-3 text-right font-normal">Loseta</th>
                <th className="border-b border-line py-2 pr-3 text-right font-normal">Firme (promedio)</th>
                {hollowHits.length > 0 && <th className="border-b border-line py-2 pr-3 text-right font-normal">Hueca (media)</th>}
                <th className="border-b border-line py-2 text-right font-normal">Diferencia</th>
              </tr>
            </thead>
            <tbody className="tnum font-mono">
              {ROWS.map(({ group, unit, get, fmt }) => {
                const z = r.z[group] ?? 0;
                const far = Math.abs(z) >= 2;
                const f = mean(firmHits.map((h) => (get ? get(h) : 0)));
                const hm = hollowHits.length ? mean(hollowHits.map((h) => (get ? get(h) : 0))) : null;
                return (
                  <tr key={group}>
                    <th className="border-b border-line py-2 pr-3 text-left font-sans font-normal text-muted">{GROUP_LABELS[group]}</th>
                    <td className="border-b border-line py-2 pr-3 text-right">
                      {get && fmt ? `${fmt(get(med))} ${unit}` : "—"}
                    </td>
                    <td className="border-b border-line py-2 pr-3 text-right text-muted">
                      {get && fmt && firmHits.length ? `${fmt(f)} ${unit}` : "—"}
                    </td>
                    {hollowHits.length > 0 && (
                      <td className="border-b border-line py-2 pr-3 text-right text-muted">{get && fmt && hm != null ? `${fmt(hm)} ${unit}` : "—"}</td>
                    )}
                    <td className={`border-b border-line py-2 text-right ${far ? "text-warn" : ""}`}>
                      {Math.abs(z).toFixed(1)}×{far ? " ▲" : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-[12px] leading-relaxed text-muted">
          «Diferencia» = cuántas veces la variación normal de la referencia firme se aleja este golpe; ▲ desde 2×.
          Con pocos golpes esa variación sale casi cero, así que se usa un mínimo (por ejemplo, 8 % en la frecuencia
          dominante): por eso la cuenta no sale solo de los promedios. Las frecuencias se comparan en proporción.
        </p>
      </div>

      {/* Cada golpe por separado: el resultado es la mediana de los tres. */}
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Golpes</p>
        <ol className="grid grid-cols-3 gap-2">
          {r.hitVerdicts.map((v, i) => (
            <li key={i} className={`flex flex-col gap-1 border p-2.5 ${VERDICT_UI[v].border}`}>
              <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
                Golpe {i + 1}
                {i === r.medianIndex ? " · mediana" : ""}
              </span>
              <span className={`flex items-center gap-1.5 text-sm ${VERDICT_UI[v].text}`}>
                <VerdictIcon verdict={v} className="h-3.5 w-3.5" />
                {VERDICT_UI[v].short}
              </span>
            </li>
          ))}
        </ol>
        {!r.agreement && <p className="text-sm text-warn">Los golpes se contradicen: conviene repetir la medición.</p>}
      </div>

      {/* Esquinas: detectan una loseta despegada solo en parte. */}
      <div className="flex flex-col gap-2">
        <p className="eyebrow">Esquinas</p>
        {tile.corners ? (
          <ul className="grid max-w-sm grid-cols-2 gap-2">
            {tile.corners.points.map((p) => (
              <li key={p.pos} className={`flex flex-col gap-1 border p-2.5 ${VERDICT_UI[p.verdict].border}`}>
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{CORNER_LABELS[p.pos]}</span>
                <span className={`flex items-center gap-1.5 text-sm ${VERDICT_UI[p.verdict].text}`}>
                  <VerdictIcon verdict={p.verdict} className="h-3.5 w-3.5" />
                  {VERDICT_UI[p.verdict].short}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Sin golpear. El centro puede sonar bien y tener una esquina despegada.</p>
        )}
        {inspection.isDemo ? (
          <Button variant="secondary" size="md" className="self-start" onClick={() => onChange(demoRetake(inspection, tile.id, "esquinas").tiles.find((t) => t.id === tile.id)!)}>
            Simular esquinas (datos de prueba)
          </Button>
        ) : (
          <ButtonLink href={`/inspeccion?id=${inspection.id}&loseta=${tile.id}&puntos=esquinas`} variant="secondary" size="md" className="self-start">
            {tile.corners ? "Repetir esquinas" : "Golpear las esquinas"}
          </ButtonLink>
        )}
      </div>

      {/* La decisión final es de la persona. */}
      <div className="flex flex-col gap-3 border-t border-line pt-5">
        <p className="eyebrow">Tu decisión</p>
        <div className="flex flex-wrap gap-2">
          <DecisionButton active={tile.decision === "confirmada"} onClick={() => setDecision("confirmada")}>
            Confirmar hallazgo
          </DecisionButton>
          <DecisionButton active={tile.decision === "descartada"} onClick={() => setDecision("descartada")}>
            Descartar
          </DecisionButton>
          {!inspection.isDemo && (
            <ButtonLink href={`/inspeccion?id=${inspection.id}&loseta=${tile.id}`} variant="ghost" size="md">
              Repetir medición
            </ButtonLink>
          )}
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="eyebrow">Notas</span>
          {/* Se guarda al salir del campo (no en cada tecla: guardar serializa toda la inspección). */}
          <textarea
            key={tile.id}
            defaultValue={tile.note ?? ""}
            maxLength={500}
            onBlur={(e) => e.target.value !== (tile.note ?? "") && onChange({ ...tile, note: e.target.value })}
            rows={2}
            placeholder="Ej.: confirmado al golpear con martillo de goma; fisura en la junta."
            className="resize-y border border-line-strong bg-transparent p-3 text-sm outline-none transition-colors placeholder:text-dim focus:border-accent"
          />
        </label>
      </div>
    </Panel>
  );
}

function PlayButton({ audio, label, accent = false }: { audio?: CompactAudio; label: string; accent?: boolean }) {
  return (
    <button
      type="button"
      disabled={!audio}
      onClick={() => audio && playCompact(audio)}
      className={`eyebrow inline-flex items-center gap-2 border px-3 py-2.5 transition-colors hover:!text-fg disabled:opacity-35 ${
        accent ? "border-accent/60 !text-accent" : "border-line-strong hover:border-fg/50"
      }`}
    >
      <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor">
        <path d="M4 2.5v11l9-5.5z" />
      </svg>
      {label}
    </button>
  );
}

function DecisionButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 border px-4 text-sm transition-colors ${
        active ? "border-fg bg-fg text-bg" : "border-line-strong hover:border-fg/50"
      }`}
    >
      {active ? "✓ " : ""}
      {children}
    </button>
  );
}
