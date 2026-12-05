"use client";
import type { Tile } from "@/lib/types";
import { ExcludedIcon, VERDICT_UI, VerdictIcon } from "./verdict";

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

/** Por debajo de este ancho por loseta el toque es incómodo: se activa el desplazamiento horizontal. */
const MIN_TILE = 44;

/**
 * Mapa de losetas dibujado como un piso real: losetas con juntas oscuras.
 * Cada loseta: identificador + icono propio + barra de estado + texto accesible.
 * En pisos grandes el mapa se desplaza en horizontal para que cada loseta siga
 * teniendo un tamaño tocable (≥ 44 px).
 */
export function TileGrid({ tiles, cols, selectedId, onSelect, showDecision = true, maxTile = 88 }: Props) {
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
      <div
        role="grid"
        aria-label="Mapa de losetas"
        className="grid gap-[3px] bg-grout p-[3px]"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(${MIN_TILE}px, 1fr))`,
          maxWidth: `max(min(100%, ${cols * maxTile}px), ${cols * (MIN_TILE + 3) + 3}px)`,
          minWidth: `${cols * (MIN_TILE + 3) + 3}px`,
        }}
      >
        {tiles.map((t) => {
          const v = t.result?.verdict ?? "pendiente";
          const ui = VERDICT_UI[v];
          const selected = t.id === selectedId;
          const decision = showDecision && t.decision ? (t.decision === "confirmada" ? "Confirmada" : "Descartada") : null;
          const badCorner = !t.excluded && !!t.corners?.points.some((p) => p.verdict !== "similar");
          const label = t.excluded ? "No aplica" : badCorner ? `${ui.label}; una esquina suena distinta` : ui.label;
          return (
            <button
              key={t.id}
              role="gridcell"
              type="button"
              onClick={() => onSelect?.(t)}
              aria-label={`${t.id}: ${label}${decision ? `, ${decision.toLowerCase()} por la persona` : ""}`}
              aria-selected={selected}
              className={`group relative aspect-square min-h-11 overflow-hidden text-left transition-colors ${
                t.excluded ? "bg-bg" : "bg-surface-2 hover:bg-surface"
              } ${t.decision === "descartada" ? "opacity-50" : ""}`}
              style={
                t.excluded
                  ? { backgroundImage: "repeating-linear-gradient(135deg, transparent 0 6px, color-mix(in srgb, var(--fg) 8%, transparent) 6px 7px)" }
                  : { boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.05), inset 0 -1px 0 rgb(0 0 0 / 0.22)" }
              }
            >
              {!t.excluded && <span aria-hidden className={`absolute inset-0 ${ui.bg}`} />}
              <span className="absolute left-1.5 top-1 font-mono text-[10px] leading-none text-muted">{t.id}</span>
              <span aria-hidden className={`absolute inset-0 flex items-center justify-center ${t.excluded ? "text-dim" : ui.text}`}>
                {t.excluded ? (
                  <ExcludedIcon className="h-[30%] w-[30%] max-h-5 max-w-5" />
                ) : (
                  <VerdictIcon verdict={v} className="h-[34%] w-[34%] max-h-6 max-w-6" />
                )}
              </span>
              {t.result && !t.excluded && <span aria-hidden className={`absolute inset-x-0 bottom-0 h-[3px] ${ui.bar}`} />}
              {decision && (
                <span aria-hidden className="absolute right-1 top-1 font-mono text-[9px] leading-none text-fg">
                  {t.decision === "confirmada" ? "CONF" : "DESC"}
                </span>
              )}
              {badCorner && (
                <span aria-hidden className="absolute bottom-1.5 right-1 border border-bad px-0.5 font-mono text-[8px] leading-tight text-bad">
                  ESQ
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
    </div>
  );
}
