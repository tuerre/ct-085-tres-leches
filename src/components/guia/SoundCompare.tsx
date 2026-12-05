"use client";
/**
 * Escuchar la diferencia: golpes SINTÉTICOS de ejemplo (firme y hueco), con
 * su forma de onda y las cifras que calcula el mismo extractor de la app.
 */
import { useMemo, useRef, useState } from "react";
import { Waveform } from "@/components/audio/Waveform";
import { extractFeatures } from "@/lib/audio/features";
import { playSynthTap } from "@/lib/audio/play";
import { firmTap, hollowTap, SR } from "@/lib/audio/synth";

const INFO = {
  firme: { title: "Firme", words: ["seco", "agudo", "corto"], color: "var(--fg)" },
  hueca: { title: "Hueca", words: ["grave", "como tambor", "con cola"], color: "var(--accent)" },
} as const;

const kHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(1).replace(".", ",")} kHz` : `${hz.toFixed(0)} Hz`);

export function SoundCompare() {
  const [last, setLast] = useState<"firme" | "hueca" | null>(null);
  const seed = useRef(2);
  const sample = useMemo(() => {
    const f = firmTap(1, 0.6);
    const h = hollowTap(1, 0.6);
    return { firme: { s: f, x: extractFeatures(f, SR) }, hueca: { s: h, x: extractFeatures(h, SR) } };
  }, []);

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 md:grid-cols-2">
        {(["firme", "hueca"] as const).map((k) => {
          const i = INFO[k];
          const f = sample[k].x;
          return (
            <button
              key={k}
              type="button"
              onClick={() => {
                playSynthTap(k, seed.current++);
                setLast(k);
              }}
              className={`group flex flex-col gap-4 rounded-2xl border p-5 text-left transition-colors ${
                last === k ? "border-accent bg-accent/[0.06]" : "border-line bg-surface/60 hover:border-line-strong"
              }`}
              aria-label={`Escuchar un golpe ${k} de ejemplo`}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="font-serif text-4xl font-light tracking-[-0.03em]">{i.title}</span>
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-fg text-bg transition-transform group-active:scale-95">
                  <svg aria-hidden viewBox="0 0 16 16" className="ml-0.5 h-4 w-4" fill="currentColor">
                    <path d="M4 2.5v11l9-5.5z" />
                  </svg>
                </span>
              </div>
              <Waveform samples={sample[k].s} height={70} color={i.color} label={`Forma de onda de un golpe ${k}`} />
              <div className="flex flex-wrap items-center gap-2">
                {i.words.map((w) => (
                  <span key={w} className="rounded-full border border-line-strong px-2.5 py-1 text-xs">
                    {w}
                  </span>
                ))}
                <span className="tnum ml-auto font-mono text-[11px] text-muted">
                  {kHz(f.dominantHz)} · {f.decayMs.toFixed(0)} ms
                </span>
              </div>
            </button>
          );
        })}
      </div>
      <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-dim">Sonidos sintéticos de ejemplo · sube el volumen</p>
    </div>
  );
}
