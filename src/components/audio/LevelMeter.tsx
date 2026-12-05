"use client";
/** Medidor de nivel compacto (barra segmentada) para pantallas donde el sonar no cabe. */
import { useEffect, useRef } from "react";

export function LevelMeter({ analyser, className = "" }: { analyser: AnalyserNode | null; className?: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const txt = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!analyser) return;
    const data = new Float32Array(analyser.fftSize);
    let raf = 0;
    let level = 0;
    let frame = 0;
    const tick = () => {
      analyser.getFloatTimeDomainData(data);
      let s = 0;
      for (let i = 0; i < data.length; i++) s += data[i] * data[i];
      const db = 20 * Math.log10(Math.sqrt(s / data.length) + 1e-9);
      const lv = Math.max(0, Math.min(1, (db + 70) / 60));
      level = lv > level ? lv : level * 0.9 + lv * 0.1;
      if (bar.current) bar.current.style.clipPath = `inset(0 ${(1 - level) * 100}% 0 0)`;
      if (txt.current && ++frame % 6 === 0) txt.current.textContent = Math.max(db, -90).toFixed(0);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [analyser]);

  return (
    <div className={`flex items-center gap-3 ${className}`} role="img" aria-label="Nivel del micrófono">
      <span className="eyebrow shrink-0 !text-[10px]">Nivel</span>
      <div className="relative h-2 flex-1 bg-[repeating-linear-gradient(90deg,var(--color-line-strong)_0_6px,transparent_6px_8px)]">
        <div
          ref={bar}
          className="absolute inset-0 bg-[repeating-linear-gradient(90deg,var(--color-accent)_0_6px,transparent_6px_8px)]"
          style={{ clipPath: "inset(0 100% 0 0)" }}
        />
      </div>
      <span className="tnum w-14 shrink-0 text-right font-mono text-xs text-fg">
        <span ref={txt}>—</span> <span className="text-[10px] text-muted">dB</span>
      </span>
    </div>
  );
}
