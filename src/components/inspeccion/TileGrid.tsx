"use client";
import type { Tile } from "@/lib/types";
import { VERDICT_UI, VerdictIcon } from "./verdict";

interface Props {
  tiles: Tile[];
  cols: number;
  selectedId?: string | null;
  onSelect?: (tile: Tile) => void;
  /** Muestra la decisión de la persona (confirmada/descartada) sobre la loseta. */
  showDecision?: boolean;
  /** Tamaño máximo de cada loseta en px. */
  maxTile?: number;
}

/**
 * Mapa de losetas dibujado como un piso real: losetas con juntas oscuras.
 * Cada loseta: identificador + icono propio + barra de estado + texto accesible.
 */
export function TileGrid({ tiles, cols, selectedId, onSelect, showDecision = true, maxTile = 88 }: Props) {
  return (
    <div
      role="grid"
      aria-label="Mapa de losetas"
      className="grid gap-[3px] bg-grout p-[3px]"
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, maxWidth: `min(100%, ${cols * maxTile}px)` }}
    >
      {tiles.map((t) => {
        const v = t.result?.verdict ?? "pendiente";
        const ui = VERDICT_UI[v];
        const selected = t.id === selectedId;
        const decision = showDecision && t.decision ? (t.decision === "confirmada" ? "Confirmada" : "Descartada") : null;
        return (
          <button
            key={t.id}
            role="gridcell"
            type="button"
            onClick={() => onSelect?.(t)}
            aria-label={`${t.id}: ${ui.label}${decision ? `, ${decision.toLowerCase()} por la persona` : ""}`}
            aria-selected={selected}
            className={`group relative aspect-square min-h-11 overflow-hidden bg-surface-2 text-left transition-colors hover:bg-[#1f1f1c] ${
              t.decision === "descartada" ? "opacity-50" : ""
            }`}
            style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.05), inset 0 -1px 0 rgb(0 0 0 / 0.4)" }}
          >
            <span aria-hidden className={`absolute inset-0 ${ui.bg}`} />
            <span className="absolute left-1.5 top-1 font-mono text-[10px] leading-none text-muted">{t.id}</span>
            <span aria-hidden className={`absolute inset-0 flex items-center justify-center ${ui.text}`}>
              <VerdictIcon verdict={v} className="h-[34%] w-[34%] max-h-6 max-w-6" />
            </span>
            {t.result && <span aria-hidden className={`absolute inset-x-0 bottom-0 h-[3px] ${ui.bar}`} />}
            {decision && (
              <span aria-hidden className="absolute right-1 top-1 font-mono text-[9px] leading-none text-fg">
                {t.decision === "confirmada" ? "CONF" : "DESC"}
              </span>
            )}
            {selected && (
              <span aria-hidden className="pointer-events-none absolute inset-0 outline outline-2 -outline-offset-2 outline-accent">
                <span className="absolute inset-[18%] animate-ping-slow rounded-full border border-accent/60" />
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
