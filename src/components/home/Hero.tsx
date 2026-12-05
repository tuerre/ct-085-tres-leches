"use client";
/**
 * Hero del inicio: compara a la vista y al oído una loseta firme y una hueca.
 *  - Escena 3D (dos probetas en corte) que se puede tocar.
 *  - Sonido: golpes SINTÉTICOS generados en el navegador (no son grabaciones).
 *  - Las cifras (frecuencia dominante, decaimiento) se calculan con el MISMO
 *    extractor que usa la inspección real, sobre esos golpes sintéticos.
 */
import dynamic from "next/dynamic";
import { useCallback, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Waveform } from "@/components/audio/Waveform";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTheme } from "@/hooks/useTheme";
import { extractFeatures } from "@/lib/audio/features";
import { firmTap, hollowTap, SR } from "@/lib/audio/synth";
import type { Kind } from "./HeroScene";

const HeroScene = dynamic(() => import("./HeroScene"), { ssr: false, loading: () => null });

const LABEL: Record<Kind, string> = { firme: "Firme", hueca: "Hueca" };

let webgl: boolean | null = null;
function hasWebGL() {
  if (webgl === null) {
    try {
      const c = document.createElement("canvas");
      webgl = !!(c.getContext("webgl2") || c.getContext("webgl"));
    } catch {
      webgl = false;
    }
  }
  return webgl;
}
const noop = () => () => {};

let audioCtx: AudioContext | null = null;
/** Reproduce un golpe sintético (solo tras un gesto de la persona). */
function playTap(kind: Kind, seed: number) {
  try {
    audioCtx ??= new AudioContext();
    void audioCtx.resume();
    const data = kind === "firme" ? firmTap(seed, 0.6) : hollowTap(seed, 0.6);
    const buf = audioCtx.createBuffer(1, data.length, SR);
    buf.copyToChannel(new Float32Array(data), 0);
    const src = audioCtx.createBufferSource();
    src.buffer = buf;
    src.connect(audioCtx.destination);
    src.start();
  } catch {
    /* sin audio: la animación sigue funcionando */
  }
}

const kHz = (hz: number) => (hz >= 1000 ? `${(hz / 1000).toFixed(1).replace(".", ",")} kHz` : `${hz.toFixed(0)} Hz`);

export function Hero() {
  const [taps, setTaps] = useState<Record<Kind, number>>({ firme: 0, hueca: 0 });
  const [last, setLast] = useState<Kind | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const { active } = useInView(box, "0px", true);
  const reduced = useReducedMotion();
  const [theme] = useTheme();
  const gl = useSyncExternalStore(noop, hasWebGL, () => null);

  // Golpes de muestra y sus características (cálculo real, ~ms).
  const sample = useMemo(() => {
    const f = firmTap(1, 0.6);
    const h = hollowTap(1, 0.6);
    return {
      firme: { samples: f, feat: extractFeatures(f, SR) },
      hueca: { samples: h, feat: extractFeatures(h, SR) },
    };
  }, []);

  const seed = useRef(2);
  const tap = useCallback((k: Kind) => {
    playTap(k, seed.current++); // fuera del setState: en desarrollo los updaters se ejecutan dos veces
    setTaps((t) => ({ ...t, [k]: t[k] + 1 }));
    setLast(k);
  }, []);

  const shown = last ?? "hueca";
  const lf = sample[shown].feat;

  return (
    <section className="relative isolate overflow-hidden border-b border-line">
      <div aria-hidden className="dot-grid pointer-events-none absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(70%_60%_at_50%_45%,#000,transparent)]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10"
        style={{ background: "radial-gradient(55% 45% at 50% 58%, var(--glow), transparent 72%)" }}
      />
      <div ref={box} className="mx-auto flex max-w-7xl flex-col px-4 pb-8 pt-8 sm:px-6 lg:min-h-[calc(100svh-4.25rem)] lg:pt-10">
        {/* Arriba: titular y lectura del último golpe */}
        <div className="relative z-10 flex items-start justify-between gap-6 lg:pointer-events-none">
          <div className="flex flex-col gap-3">
            {/* El titular conserva la tipografía original de la marca (Geist, seminegrita). */}
            <h1 className="font-brand text-[clamp(4.4rem,13vw,10.5rem)] font-semibold leading-[0.8] tracking-[-0.045em]">
              Toc. <span className="text-gradient pr-[0.05em]">Toc.</span>
            </h1>
            <p className="max-w-md text-[clamp(1.15rem,2.2vw,1.6rem)] font-medium leading-[1.15] tracking-[-0.025em]">
              Escucha lo que la vista no ve: losetas despegadas o con huecos debajo.
            </p>
          </div>
          <dl className="hidden shrink-0 text-right font-mono text-[11px] leading-relaxed text-muted lg:block" aria-live="polite">
            <dt className="eyebrow !text-[10px]">Último golpe</dt>
            <dd className="text-fg">
              {LABEL[shown]} · {kHz(lf.dominantHz)} · {lf.decayMs.toFixed(0)} ms
            </dd>
            <dd>graves {Math.round(lf.lowBandRatio * 100)}% de la energía</dd>
          </dl>
        </div>

        {/* Escena 3D: en móvil es un bloque; en escritorio ocupa todo el fondo */}
        <div className="relative -mx-4 h-[44svh] min-h-[280px] sm:-mx-6 lg:absolute lg:inset-0 lg:mx-0 lg:h-auto">
          {gl === false ? (
            <SceneFallback />
          ) : (
            gl && <HeroScene taps={taps} onTap={tap} active={active} reducedMotion={reduced} theme={theme} />
          )}
        </div>

        {/* Abajo: texto y botones · golpear · comparación */}
        <div className="relative z-10 grid gap-6 lg:mt-auto lg:grid-cols-[1fr_auto_1fr] lg:items-end lg:pointer-events-none">
          <div className="order-3 flex flex-col gap-5 lg:order-none lg:pointer-events-auto">
            <p className="max-w-sm text-[15px] leading-relaxed text-muted">
              Golpeas cada loseta, el navegador la compara con una loseta firme de referencia y arma un mapa de zonas
              sospechosas. La decisión final es tuya.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <ButtonLink href="/inspeccion" className="sm:min-w-52">
                Iniciar inspección
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" className="sm:min-w-40">
                Ver demo
              </ButtonLink>
            </div>
          </div>

          <div className="order-1 flex flex-col items-center gap-2 lg:order-none lg:pointer-events-auto">
            <div className="flex gap-2" role="group" aria-label="Golpear una loseta de muestra">
              {(["firme", "hueca"] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => tap(k)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm backdrop-blur transition-colors ${
                    last === k ? "border-fg bg-fg text-bg" : "border-line-strong bg-bg/50 hover:border-fg/50"
                  }`}
                >
                  <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3" fill="currentColor">
                    <path d="M4 2.5v11l9-5.5z" />
                  </svg>
                  Golpear {k}
                </button>
              ))}
            </div>
            <p className="eyebrow !text-[10px]">o toca una loseta · con sonido</p>
          </div>

          <figure className="order-2 w-full rounded-2xl border border-line bg-bg/60 p-4 backdrop-blur-md lg:order-none lg:max-w-sm lg:justify-self-end lg:pointer-events-auto">
            <figcaption className="eyebrow mb-3 flex items-center gap-2 !text-[10px]">
              <span aria-hidden className="h-1.5 w-1.5 bg-accent" />
              Comparación · calculada en tu navegador
            </figcaption>
            {(["firme", "hueca"] as const).map((k) => {
              const f = sample[k].feat;
              return (
                <div
                  key={k}
                  className={`grid grid-cols-[3.5rem_1fr] items-center gap-3 border-t border-line py-2 transition-opacity ${
                    last && last !== k ? "opacity-45" : ""
                  }`}
                >
                  <div className="flex flex-col">
                    <span className="text-sm font-medium">{LABEL[k]}</span>
                    <span className="tnum font-mono text-[10px] text-muted">{f.decayMs.toFixed(0)} ms</span>
                  </div>
                  <Waveform
                    samples={sample[k].samples}
                    height={34}
                    color={k === "hueca" ? "var(--accent)" : "var(--fg)"}
                    label={`Forma de onda de un golpe ${k}: se apaga en ${f.decayMs.toFixed(0)} ms`}
                  />
                </div>
              );
            })}
            <p className="mt-1 text-[11px] leading-snug text-muted">
              Golpes sintéticos ilustrativos. La hueca suena más grave ({kHz(sample.hueca.feat.dominantHz)} frente a{" "}
              {kHz(sample.firme.feat.dominantHz)}) y tarda más en apagarse.
            </p>
          </figure>
        </div>
      </div>
    </section>
  );
}

/** Corte 2D de las dos probetas para equipos sin WebGL. */
function SceneFallback() {
  const block = (x: number, hollow: boolean) => (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="120" width="150" height="46" style={{ fill: "#4a4a45" }} />
      {hollow ? (
        <>
          <rect x="0" y="108" width="24" height="12" style={{ fill: "#8c8a80" }} />
          <rect x="126" y="108" width="24" height="12" style={{ fill: "#8c8a80" }} />
        </>
      ) : (
        <rect x="0" y="108" width="150" height="12" style={{ fill: "#8c8a80" }} />
      )}
      <rect x="2" y="100" width="146" height="8" style={{ fill: "#ecebe5" }} />
      <text x="75" y="186" textAnchor="middle" fontSize="10" className="fill-muted font-mono">
        {hollow ? "HUECA · VACÍO" : "FIRME"}
      </text>
    </g>
  );
  return (
    <svg viewBox="0 0 400 200" className="absolute inset-0 h-full w-full" role="img" aria-label="Corte de una loseta firme y una hueca">
      {block(30, false)}
      {block(220, true)}
    </svg>
  );
}
