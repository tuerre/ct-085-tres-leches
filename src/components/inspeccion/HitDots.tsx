import type { DetectedHit } from "@/lib/audio/onset";

export const REJECT_TEXT: Record<Exclude<DetectedHit["status"], "ok">, string> = {
  saturado: "Golpe saturado. Golpea más suave o aleja un poco el teléfono, y repítelo.",
  debil: "Te oí, pero muy bajito. Golpea más firme o acerca el teléfono, y repítelo.",
  ruido: "Hay mucha bulla para medir bien este golpe. Golpea más fuerte, acerca el teléfono o espera silencio.",
  no_golpe: "Eso no sonó a golpe (voz, ruido o algo arrastrado). No se contó: repite el golpe.",
};

const REJECT_LABEL: Record<Exclude<DetectedHit["status"], "ok">, string> = {
  saturado: "Saturado",
  debil: "Débil",
  ruido: "Bulla",
  no_golpe: "Ignorado",
};

/** Contador de golpes: segmentos que se llenan, como un medidor. */
export function HitDots({ count, target, label }: { count: number; target: number; label?: string }) {
  const n = Math.max(target, count);
  return (
    <div className="flex w-full flex-col gap-2" aria-live="polite">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{label ?? "Golpes válidos"}</span>
        <span className="tnum font-mono text-sm">
          <span className="text-fg">{String(count).padStart(2, "0")}</span>
          <span className="text-dim"> / {String(target).padStart(2, "0")}</span>
        </span>
      </div>
      <div className="flex gap-1" aria-hidden>
        {Array.from({ length: n }, (_, i) => (
          <span key={i} className={`h-1.5 flex-1 transition-colors ${i < count ? "bg-accent" : "bg-line-strong"}`} />
        ))}
      </div>
    </div>
  );
}

export function RejectNotice({ status }: { status: DetectedHit["status"] | null }) {
  if (!status || status === "ok") return null;
  return (
    <p role="alert" className="flex gap-3 border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm text-fg">
      <span className="eyebrow shrink-0 !text-warn">{REJECT_LABEL[status]}</span>
      <span>{REJECT_TEXT[status]}</span>
    </p>
  );
}
