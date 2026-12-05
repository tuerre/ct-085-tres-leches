"use client";
/**
 * Visual del inicio: un piso en perspectiva que se "golpea" loseta por loseta.
 * Es una SIMULACIÓN ILUSTRATIVA (se rotula así): los valores no son mediciones.
 * Con prefers-reduced-motion se muestra el estado final, sin animación.
 * La animación se pausa cuando sale de pantalla o la pestaña está oculta.
 */
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useInView } from "@/hooks/useInView";
import { VERDICT_UI, VerdictIcon } from "@/components/inspeccion/verdict";
import type { Verdict } from "@/lib/audio/classify";
import { tileId } from "@/lib/types";

const ROWS = 5;
const COLS = 6;
// Patrón ilustrativo: un grupo contiguo distinto (abajo a la derecha) y dos dudosas.
const PATTERN: Verdict[] = [
  "similar", "similar", "similar", "similar", "similar", "similar",
  "similar", "similar", "dudoso", "similar", "similar", "similar",
  "similar", "similar", "similar", "similar", "distinto", "dudoso",
  "similar", "similar", "similar", "distinto", "distinto", "similar",
  "similar", "similar", "similar", "similar", "similar", "similar",
];
const NOTES: Record<Verdict, string> = {
  similar: "Decaimiento y timbre dentro de la variación de la referencia.",
  dudoso: "Queda entre la referencia firme y la hueca: repetir golpes.",
  distinto: "Decaimiento más largo y más energía en graves que la referencia.",
};

export function HeroFloor() {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0); // cuántas losetas se han golpeado
  const total = ROWS * COLS;
  const root = useRef<HTMLDivElement>(null);
  const { active: inView } = useInView(root);

  useEffect(() => {
    if (reduced || !inView) return;
    const id = setInterval(() => setStep((s) => (s >= total + 6 ? 0 : s + 1)), 520);
    return () => clearInterval(id);
  }, [reduced, inView, total]);

  const shown = reduced ? total : Math.min(step, total);
  const current = shown > 0 ? shown - 1 : -1;
  const cur = current >= 0 ? PATTERN[current] : null;
  const flagged = PATTERN.slice(0, shown).filter((v) => v === "distinto").length;

  return (
    <div ref={root} className="relative flex flex-col gap-6">
      <div className="relative mx-auto aspect-[4/3] w-full max-w-[560px]" style={{ perspective: "1100px" }}>
        <div
          className="absolute inset-[8%_6%] grid gap-[4px] bg-grout p-[4px] shadow-[0_60px_80px_-30px_rgb(0_0_0/0.55)]"
          style={{
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            transform: "rotateX(56deg) rotateZ(-34deg)",
            transformStyle: "preserve-3d",
          }}
          aria-hidden
        >
          {PATTERN.map((v, i) => {
            const done = i < shown;
            const ui = VERDICT_UI[done ? v : "pendiente"];
            const active = i === current && !reduced;
            return (
              <div
                key={i}
                className="relative bg-surface-2 transition-colors duration-500"
                style={{ boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.06)" }}
              >
                <div className={`absolute inset-0 transition-colors duration-500 ${done ? ui.bg : ""}`} />
                {done && <div className={`absolute inset-x-0 bottom-0 h-[3px] ${ui.bar}`} />}
                {done && (
                  <div className={`absolute inset-0 flex items-center justify-center ${ui.text}`}>
                    <VerdictIcon verdict={v} className="h-[38%] w-[38%]" />
                  </div>
                )}
                {active && (
                  <>
                    <span key={`a${step}`} className="absolute inset-0 animate-ping-slow rounded-full border-2 border-accent" />
                    <span key={`b${step}`} className="absolute -inset-3 animate-ping-slow rounded-full border border-accent/50 [animation-delay:150ms]" />
                    <span className="absolute inset-0 outline outline-2 outline-accent" />
                  </>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Lectura del último golpe (simulada). */}
      <div className="grid grid-cols-[auto_1fr] gap-x-5 gap-y-1 border-t border-line pt-4">
        <span className="eyebrow">Loseta</span>
        <span className="eyebrow">Resultado</span>
        <span className="tnum font-mono text-3xl tracking-tight">{current >= 0 ? tileId(Math.floor(current / COLS), current % COLS) : "—"}</span>
        <span className={`flex items-center gap-2 font-mono text-sm uppercase tracking-[0.06em] ${cur ? VERDICT_UI[cur].text : "text-dim"}`}>
          {cur && <VerdictIcon verdict={cur} className="h-4 w-4" />}
          {cur ? VERDICT_UI[cur].label : "Esperando golpe"}
        </span>
        <span />
        <span className="text-sm text-muted">{cur ? NOTES[cur] : "Golpea la loseta marcada."}</span>
      </div>
      <div className="flex items-center justify-between">
        <span className="eyebrow !text-dim">Simulación ilustrativa · no son mediciones</span>
        <span className="eyebrow tnum">
          {String(shown).padStart(2, "0")}/{total} · <span className="text-bad">{flagged} revisar</span>
        </span>
      </div>
    </div>
  );
}
