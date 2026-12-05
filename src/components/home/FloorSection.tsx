"use client";
/**
 * Contenedor del corte 3D: carga three.js solo si hay WebGL y cuando la
 * sección se acerca a la pantalla. Sin WebGL muestra un corte en SVG.
 */
import dynamic from "next/dynamic";
import { useRef, useSyncExternalStore } from "react";
import { useInView } from "@/hooks/useInView";
import { useReducedMotion } from "@/hooks/useReducedMotion";

const FloorScene = dynamic(() => import("./FloorScene"), { ssr: false, loading: () => null });

/** Si quieren usar un modelo propio, pongan el .glb en /public y su ruta aquí. */
const MODEL_URL: string | undefined = undefined;

let webgl: boolean | null = null;
function hasWebGL(): boolean {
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

export function FloorSection() {
  const box = useRef<HTMLDivElement>(null);
  const { active: near, seen } = useInView(box, "200px");
  const reduced = useReducedMotion();
  // null en el servidor; en el cliente, si hay WebGL.
  const gl = useSyncExternalStore(noop, hasWebGL, () => null);

  return (
    <div ref={box} className="relative aspect-[4/3] w-full overflow-hidden border border-line bg-bg sm:aspect-[16/9]">
      {gl === false ? (
        <SectionFallback />
      ) : (
        gl && seen && <FloorScene active={near} reducedMotion={reduced} modelUrl={MODEL_URL} />
      )}
      <ul className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-fg">
        {[
          ["#e2e0d8", "Cerámica"],
          ["#77776e", "Pegamento"],
          ["transparent", "Vacío (sin pegamento)"],
          ["#3a3a36", "Contrapiso"],
        ].map(([c, l]) => (
          <li key={l} className="flex items-center gap-2">
            <span aria-hidden className="h-2.5 w-2.5 border border-line-strong" style={{ background: c }} />
            {l}
          </li>
        ))}
      </ul>
      <span className="eyebrow pointer-events-none absolute bottom-2 left-3 !text-[10px]">
        Corte ilustrativo · no a escala
      </span>
    </div>
  );
}

/** Corte 2D equivalente para equipos sin WebGL. */
function SectionFallback() {
  const tiles = [0, 1, 2, 3, 4];
  return (
    <svg viewBox="0 0 400 200" className="absolute inset-0 h-full w-full" role="img" aria-label="Corte de un piso: cerámica, pegamento y contrapiso, con un vacío bajo una loseta">
      <rect x="20" y="130" width="360" height="45" fill="#3a3a36" />
      {tiles.map((i) =>
        i === 3 ? (
          <g key={i}>
            <rect x={20 + i * 72} y="116" width="10" height="14" fill="#77776e" />
            <rect x={20 + i * 72 + 58} y="116" width="10" height="14" fill="#77776e" />
          </g>
        ) : (
          <rect key={i} x={20 + i * 72} y="116" width="72" height="14" fill="#77776e" />
        ),
      )}
      {tiles.map((i) => (
        <rect key={i} x={22 + i * 72} y="106" width="68" height="10" fill="#e2e0d8" />
      ))}
      <text x="258" y="127" fill="#ededE8" fontSize="8" fontFamily="monospace">VACÍO</text>
      <text x="24" y="100" fill="#8a8a83" fontSize="8" fontFamily="monospace">CERÁMICA</text>
      <text x="24" y="190" fill="#8a8a83" fontSize="8" fontFamily="monospace">CONTRAPISO</text>
    </svg>
  );
}
