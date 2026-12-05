/**
 * Primitivas visuales: etiquetas, lecturas numéricas y paneles.
 * Todo usa variables de tema, así que funciona en modo claro y oscuro.
 */
import type { ReactNode } from "react";

/** Etiqueta superior: "■ 01 Problema" (cuadrito, número opcional y texto). */
export function Eyebrow({ index, children, className = "" }: { index?: string; children: ReactNode; className?: string }) {
  return (
    <p className={`eyebrow flex items-center gap-2 !text-accent ${className}`}>
      <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-[2px] bg-accent" />
      {index && <span className="tnum text-fg">{index}</span>}
      <span>{children}</span>
    </p>
  );
}

/** Cuatro marcas de esquina sobre un contenedor `relative`. */
export function Corners({ size = 10, className = "border-line-strong" }: { size?: number; className?: string }) {
  const s = { width: size, height: size };
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0">
      <span style={s} className={`absolute left-0 top-0 border-l border-t ${className}`} />
      <span style={s} className={`absolute right-0 top-0 border-r border-t ${className}`} />
      <span style={s} className={`absolute bottom-0 left-0 border-b border-l ${className}`} />
      <span style={s} className={`absolute bottom-0 right-0 border-b border-r ${className}`} />
    </span>
  );
}

/** Lectura de instrumento: etiqueta pequeña + valor en monoespaciada. */
export function Readout({
  label,
  value,
  unit,
  tone = "fg",
  className = "",
}: {
  label: string;
  value: ReactNode;
  unit?: string;
  tone?: "fg" | "accent" | "ok" | "warn" | "bad" | "muted";
  className?: string;
}) {
  const color = { fg: "text-fg", accent: "text-accent", ok: "text-ok", warn: "text-warn", bad: "text-bad", muted: "text-muted" }[tone];
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <span className="eyebrow !text-[10px]">{label}</span>
      <span className={`tnum font-mono text-lg leading-none ${color}`}>
        {value}
        {unit && <span className="ml-1 text-xs text-muted">{unit}</span>}
      </span>
    </div>
  );
}

/** Panel: tarjeta redondeada con borde fino. */
export function Panel({ children, className = "", corners = false }: { children: ReactNode; className?: string; corners?: boolean }) {
  return (
    <div className={`relative rounded-2xl border border-line bg-surface/70 ${className}`}>
      {corners && <Corners className="border-fg/40" size={8} />}
      {children}
    </div>
  );
}

/** Indicador de estado en vivo: punto que parpadea + texto. */
export function LiveDot({ label, tone = "accent" }: { label: string; tone?: "accent" | "muted" | "bad" }) {
  const c = tone === "accent" ? "bg-accent" : tone === "bad" ? "bg-bad" : "bg-dim";
  return (
    <span className="eyebrow inline-flex items-center gap-2">
      <span className="relative inline-flex h-1.5 w-1.5">
        {tone === "accent" && <span className={`absolute inset-0 rounded-full ${c} animate-ping-slow`} />}
        <span className={`relative h-1.5 w-1.5 rounded-full ${c}`} />
      </span>
      {label}
    </span>
  );
}

export function ArrowIcon({ className = "" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={`h-4 w-4 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M3 8h10M9 4l4 4-4 4" strokeLinecap="square" />
    </svg>
  );
}

/** Marca de Toc Toc: ondas concéntricas. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    // Mismo dibujo que el favicon (src/app/icon.svg): piso de 2×2 losetas y la
    // hueca en color de acento con su onda. Usa los colores del tema.
    <svg aria-hidden viewBox="0 0 24 24" className={`h-5 w-5 ${className}`} fill="none">
      <rect x="1" y="1" width="10" height="10" rx="1.8" fill="currentColor" />
      <rect x="13" y="1" width="10" height="10" rx="1.8" fill="currentColor" />
      <rect x="1" y="13" width="10" height="10" rx="1.8" fill="currentColor" />
      <rect x="13" y="13" width="10" height="10" rx="1.8" fill="var(--accent)" />
      <circle cx="18" cy="18" r="2.9" stroke="var(--accent-ink)" strokeWidth="1.1" />
      <circle cx="18" cy="18" r="1.1" fill="var(--accent-ink)" />
    </svg>
  );
}
