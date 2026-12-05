"use client";
/**
 * Sección "La obra": historia contada con el scroll sobre una escena 3D fija
 * (sticky). La escena se descarga solo cuando la sección se acerca a la
 * pantalla y se congela cuando sale. Con movimiento reducido se muestra el
 * estado final, sin recorrido; sin WebGL quedan solo los textos.
 */
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useTheme } from "@/hooks/useTheme";
import { ButtonLink } from "@/components/ui/Button";
import { captionAt, clamp01, SCAN_ORDER, scannedAt } from "./obraPlan";

const ObraScene = dynamic(() => import("./ObraScene"), { ssr: false, loading: () => null });

const CAPTIONS = [
  {
    k: "La obra",
    t: "Miles de losetas.",
    b: "Un edificio de cinco pisos lleva miles de piezas de cerámica. Ninguna avisa si quedó mal pegada.",
  },
  {
    k: "La entrega",
    t: "Se ve perfecto.",
    b: "El acabado se entrega impecable. Los vacíos de pegamento quedan debajo, donde nadie mira.",
  },
  {
    k: "Sin romper nada",
    t: "Abramos un piso.",
    b: "Para encontrarlos no hace falta levantar una sola pieza. Basta con escuchar.",
  },
  {
    k: "Toc Toc",
    t: "Cada loseta, un sonido.",
    b: "Loseta por loseta, en zigzag. El mapa marca las que suenan distinto y tú decides qué revisar.",
  },
] as const;

const HOLLOW_TOTAL = SCAN_ORDER.filter((t) => t.hollow).length;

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

/** Alto que ocupa la barra de navegación fija (top-[5rem] = 80 px), en píxeles. */
const stickyTop = () => 5 * parseFloat(getComputedStyle(document.documentElement).fontSize || "16");

export function ObraStory() {
  const section = useRef<HTMLElement>(null);
  const progress = useRef(0);
  const [step, setStep] = useState({ caption: 0, scanned: 0 });
  const reduced = useReducedMotion();
  const [theme] = useTheme();
  const gl = useSyncExternalStore(noop, hasWebGL, () => null);
  const { active, seen } = useInView(section, "600px");

  useEffect(() => {
    if (reduced) return;
    const update = () => {
      const el = section.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      // La escena queda fija debajo de la barra de navegación (STICKY_TOP), así
      // que el recorrido empieza cuando la sección llega ahí y termina cuando su
      // final asoma por abajo.
      const top = stickyTop();
      const p = clamp01((top - r.top) / Math.max(1, r.height - (window.innerHeight - top)));
      progress.current = p;
      const next = { caption: captionAt(p), scanned: scannedAt(p) };
      setStep((s) => (s.caption === next.caption && s.scanned === next.scanned ? s : next));
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [reduced]);

  const read = useCallback(() => progress.current, []);
  const caption = reduced ? 3 : step.caption;
  const scanned = reduced ? SCAN_ORDER.length : step.scanned;
  const flagged = SCAN_ORDER.slice(0, scanned).filter((t) => t.hollow).length;
  const story = !reduced && gl !== false;
  const c = CAPTIONS[caption];

  return (
    <section
      ref={section}
      aria-label="La obra: por qué hace falta escuchar cada loseta"
      className="relative border-t border-line"
      style={{ height: story ? "420svh" : undefined }}
    >
      <div className={`${story ? "sticky top-[5rem] h-[calc(100svh-5rem)]" : "h-[90svh] min-h-[560px]"} relative overflow-hidden`}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(60% 55% at 60% 55%, var(--glow), transparent 70%)" }}
        />
        <div className="absolute inset-0">{seen && gl && <ObraScene progress={read} active={active} reducedMotion={reduced} theme={theme} />}</div>

        {/* Degradado para que el texto se lea sobre la escena */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 lg:hidden"
          style={{ background: "linear-gradient(to top, var(--bg) 8%, transparent)" }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 hidden w-1/2 lg:block"
          style={{ background: "linear-gradient(to right, var(--bg) 0%, color-mix(in srgb, var(--bg) 60%, transparent) 45%, transparent)" }}
        />

        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-10 sm:px-6 lg:justify-center lg:pb-0">
          <div className="max-w-md">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={caption}
                initial={{ opacity: 0, y: 24, filter: "blur(6px)" }}
                animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                exit={{ opacity: 0, y: -16, filter: "blur(6px)" }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-col gap-4"
              >
                <p className="eyebrow flex items-center gap-2 !text-accent">
                  <span className="tnum font-mono">{String(caption + 1).padStart(2, "0")}/04</span>
                  {c.k}
                </p>
                <h2 className="display text-[clamp(2.6rem,6.5vw,5.2rem)] leading-[0.95]">{c.t}</h2>
                <p className="text-[15px] leading-relaxed text-muted sm:text-base">{c.b}</p>
              </motion.div>
            </AnimatePresence>

            {caption === 3 && (
              <div className="mt-6 flex flex-col gap-4">
                <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line text-sm" aria-live="polite">
                  <div className="bg-bg/80 px-4 py-3 backdrop-blur">
                    <dt className="eyebrow !text-[10px]">Golpeadas</dt>
                    <dd className="tnum mt-1 font-mono text-xl text-fg">
                      {scanned}
                      <span className="text-muted">/{SCAN_ORDER.length}</span>
                    </dd>
                  </div>
                  <div className="bg-bg/80 px-4 py-3 backdrop-blur">
                    <dt className="eyebrow !text-[10px]">Suenan distinto</dt>
                    <dd className="tnum mt-1 font-mono text-xl text-accent">
                      {flagged}
                      <span className="text-muted">/{HOLLOW_TOTAL}</span>
                    </dd>
                  </div>
                </dl>
                <div className="grid grid-cols-2 gap-2 sm:flex">
                  <ButtonLink href="/guia" variant="secondary" className="sm:min-w-44">
                    Cómo golpear
                  </ButtonLink>
                  <ButtonLink href="/inspeccion" className="sm:min-w-44">
                    Iniciar inspección
                  </ButtonLink>
                </div>
                <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-dim">Simulación ilustrativa · no son mediciones</p>
              </div>
            )}
          </div>
        </div>

        {/* Avance de la historia */}
        {story && (
          <ol aria-hidden className="absolute right-4 top-1/2 hidden -translate-y-1/2 flex-col gap-3 sm:flex">
            {CAPTIONS.map((x, i) => (
              <li key={x.k} className="flex items-center justify-end gap-2">
                <span className={`font-mono text-[10px] uppercase tracking-[0.08em] transition-opacity ${i === caption ? "text-fg opacity-100" : "opacity-0"}`}>
                  {x.k}
                </span>
                <span className={`block h-6 w-[3px] rounded-full transition-colors ${i <= caption ? "bg-accent" : "bg-line-strong"}`} />
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  );
}
