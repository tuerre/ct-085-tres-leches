/**
 * Presentación de los resultados. Nunca se depende solo del color:
 * cada estado tiene icono propio y texto. Ninguna etiqueta dice "seguro".
 */
import type { Verdict, Confidence } from "@/lib/audio/classify";

type V = Verdict | "pendiente";

export const VERDICT_UI: Record<
  V,
  { label: string; short: string; glyph: string; text: string; bg: string; border: string; bar: string }
> = {
  similar: {
    label: "Similar a la referencia",
    short: "Similar",
    glyph: "✓",
    text: "text-ok",
    bg: "bg-ok/[0.07]",
    border: "border-ok/40",
    bar: "bg-ok",
  },
  dudoso: {
    label: "Dudoso",
    short: "Dudoso",
    glyph: "?",
    text: "text-warn",
    bg: "bg-warn/[0.08]",
    border: "border-warn/45",
    bar: "bg-warn",
  },
  distinto: {
    label: "Distinto: revisar",
    short: "Revisar",
    glyph: "!",
    text: "text-bad",
    bg: "bg-bad/[0.10]",
    border: "border-bad/50",
    bar: "bg-bad",
  },
  pendiente: {
    label: "Sin medir",
    short: "Sin medir",
    glyph: "·",
    text: "text-dim",
    bg: "bg-transparent",
    border: "border-line",
    bar: "bg-dim",
  },
};

export const CONFIDENCE_LABEL: Record<Confidence, string> = {
  // "Margen": qué tan lejos quedó del límite. No es una probabilidad de acierto.
  alta: "Margen alto",
  media: "Margen medio",
  baja: "Margen estrecho",
};

/** Icono de cada estado (formas distintas, legibles sin color). */
export function VerdictIcon({ verdict, className = "h-4 w-4" }: { verdict: V; className?: string }) {
  const common = { viewBox: "0 0 16 16", fill: "none", stroke: "currentColor", strokeWidth: 1.6, className, "aria-hidden": true };
  switch (verdict) {
    case "similar":
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.5" />
          <path d="M5 8.2l2 2 4-4.4" strokeLinecap="square" />
        </svg>
      );
    case "dudoso":
      return (
        <svg {...common}>
          <path d="M8 1.8l6.2 6.2L8 14.2 1.8 8z" />
          <path d="M6.4 6.4a1.7 1.7 0 113 1c-.6.5-1.4.8-1.4 1.7" strokeLinecap="square" />
          <circle cx="8" cy="11.3" r="0.4" fill="currentColor" />
        </svg>
      );
    case "distinto":
      return (
        <svg {...common}>
          <path d="M8 1.8l6.6 11.7H1.4z" strokeLinejoin="miter" />
          <path d="M8 6v3.6" strokeLinecap="square" />
          <circle cx="8" cy="11.6" r="0.4" fill="currentColor" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="6.5" strokeDasharray="2 2.5" />
        </svg>
      );
  }
}

export function VerdictBadge({ verdict, size = "md" }: { verdict: V; size?: "sm" | "md" }) {
  const ui = VERDICT_UI[verdict];
  return (
    <span
      className={`inline-flex w-fit items-center gap-2 rounded-[3px] border font-mono uppercase tracking-[0.08em] ${ui.text} ${ui.border} ${ui.bg} ${
        size === "sm" ? "px-1.5 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"
      }`}
    >
      <VerdictIcon verdict={verdict} className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {ui.label}
    </span>
  );
}

/** Icono de "no aplica": loseta excluida del recorrido. */
export function ExcludedIcon({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} className={className} aria-hidden>
      <rect x="2" y="2" width="12" height="12" />
      <path d="M2 14L14 2" />
    </svg>
  );
}

export function Legend({ withExcluded = false }: { withExcluded?: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-2">
      {(["similar", "dudoso", "distinto", "pendiente"] as const).map((v) => (
        <li key={v} className={`eyebrow flex items-center gap-1.5 !text-[10px] ${VERDICT_UI[v].text}`}>
          <VerdictIcon verdict={v} className="h-3.5 w-3.5" />
          <span className="text-muted">{VERDICT_UI[v].label}</span>
        </li>
      ))}
      {withExcluded && (
        <li className="eyebrow flex items-center gap-1.5 !text-[10px] text-dim">
          <ExcludedIcon className="h-3.5 w-3.5" />
          <span className="text-muted">No aplica</span>
        </li>
      )}
    </ul>
  );
}
