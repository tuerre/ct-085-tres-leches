/**
 * Ilustraciones de la guía de golpeo (/guia). Son SVG puros, animados con CSS
 * (keyframes en globals.css), así que no cargan JavaScript y respetan
 * "reducir movimiento" del sistema. Usan las variables del tema.
 */
import type { CSSProperties } from "react";

const tile: CSSProperties = { fill: "var(--surface-2)", stroke: "var(--fg)", strokeWidth: 1.2 };
const steel: CSSProperties = { stroke: "var(--muted)" };
const pivot = (x: number, y: number): CSSProperties => ({ transformOrigin: `${x}px ${y}px`, transformBox: "view-box" });
const center: CSSProperties = { transformBox: "fill-box", transformOrigin: "center" };

/** Corte de piso: contrapiso, pegamento y loseta. */
function Section({ id, partial = false }: { id: string; partial?: boolean }) {
  return (
    <>
      <defs>
        <pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="7" style={{ stroke: "var(--line-strong)" }} strokeWidth="2" />
        </pattern>
      </defs>
      <rect x="16" y="122" width="288" height="34" style={{ fill: "color-mix(in srgb, var(--muted) 18%, transparent)" }} />
      <rect x="16" y="122" width="288" height="34" fill={`url(#${id})`} />
      {partial ? (
        <>
          <rect x="34" y="113" width="60" height="9" style={{ fill: "color-mix(in srgb, var(--muted) 50%, transparent)" }} />
          <rect x="226" y="113" width="60" height="9" style={{ fill: "color-mix(in srgb, var(--muted) 50%, transparent)" }} />
        </>
      ) : (
        <rect x="34" y="113" width="252" height="9" style={{ fill: "color-mix(in srgb, var(--muted) 50%, transparent)" }} />
      )}
      <rect x="32" y="103" width="256" height="10" rx="1.5" style={tile} />
    </>
  );
}

/** El golpe visto de costado: "tap" rebota (bien), "press" se queda apoyado (mal). */
export function StrikeArt({ variant }: { variant: "tap" | "press" }) {
  const ok = variant === "tap";
  return (
    <svg viewBox="0 0 320 170" className="h-auto w-full" role="img" aria-label={ok ? "Varilla que golpea la loseta y rebota" : "Varilla que se queda apoyada sobre la loseta"}>
      <Section id={`hatch-${variant}`} />
      {ok &&
        [0, 0.14].map((d) => (
          <ellipse
            key={d}
            cx="160"
            cy="103"
            rx="30"
            ry="7"
            className="animate-hit-ring"
            style={{ ...center, fill: "none", stroke: "var(--accent)", strokeWidth: 2, animationDelay: `${d}s` }}
          />
        ))}
      <g className={ok ? "animate-rod-tap" : "animate-rod-press"} style={pivot(268, 30)}>
        <line x1="268" y1="30" x2="166" y2="95" style={steel} strokeWidth="5" strokeLinecap="round" />
        <circle cx="162" cy="98" r="6.5" style={{ fill: "var(--fg)" }} />
        <line x1="262" y1="34" x2="292" y2="15" style={{ stroke: "var(--accent)" }} strokeWidth="13" strokeLinecap="round" />
      </g>
      {!ok && (
        <g style={{ stroke: "var(--bad)" }} strokeWidth="2" strokeLinecap="round">
          <path d="M150 80 l8 8 M158 80 l-8 8" />
        </g>
      )}
    </svg>
  );
}

/** Herramientas: cuál usar y cuál evitar. */
export function ToolArt({ kind }: { kind: "varilla" | "destornillador" | "martillo" | "nudillos" }) {
  const label = {
    varilla: "Varilla metálica con punta de bola",
    destornillador: "Destornillador: se golpea con el mango",
    martillo: "Martillo de acero",
    nudillos: "Nudillos",
  }[kind];
  return (
    <svg viewBox="0 0 160 90" className="h-auto w-full" role="img" aria-label={label}>
      {kind === "varilla" && (
        <>
          <line x1="26" y1="70" x2="126" y2="24" style={steel} strokeWidth="4" strokeLinecap="round" />
          <line x1="22" y1="72" x2="50" y2="59" style={{ stroke: "var(--accent)" }} strokeWidth="10" strokeLinecap="round" />
          <circle cx="131" cy="21" r="8" style={{ fill: "var(--fg)" }} />
          <circle cx="131" cy="21" r="14" className="animate-ping-slow" style={{ ...center, fill: "none", stroke: "var(--accent)", strokeWidth: 1.5 }} />
        </>
      )}
      {kind === "destornillador" && (
        <>
          <line x1="80" y1="44" x2="134" y2="18" style={steel} strokeWidth="3.5" strokeLinecap="round" />
          <path d="M134 18 l6 -3" style={steel} strokeWidth="2" />
          <line x1="32" y1="66" x2="80" y2="44" style={{ stroke: "var(--accent)" }} strokeWidth="17" strokeLinecap="round" />
          <circle cx="24" cy="70" r="12" className="animate-ping-slow" style={{ ...center, fill: "none", stroke: "var(--accent)", strokeWidth: 1.5 }} />
        </>
      )}
      {kind === "martillo" && (
        <>
          <line x1="44" y1="80" x2="104" y2="28" style={{ stroke: "var(--dim)" }} strokeWidth="6" strokeLinecap="round" />
          <rect x="86" y="10" width="44" height="18" rx="2" transform="rotate(-41 108 19)" style={{ fill: "var(--muted)" }} />
        </>
      )}
      {kind === "nudillos" && (
        <>
          <rect x="44" y="34" width="72" height="40" rx="16" style={{ fill: "none", stroke: "var(--muted)", strokeWidth: 2 }} />
          {[56, 72, 88, 104].map((x) => (
            <circle key={x} cx={x} cy="36" r="7" style={{ fill: "var(--bg)", stroke: "var(--muted)", strokeWidth: 2 }} />
          ))}
          <path d="M44 56 q-14 -4 -10 -16" style={{ fill: "none", stroke: "var(--muted)", strokeWidth: 2 }} />
        </>
      )}
    </svg>
  );
}

/** Silencio: sin hablar ni ruido de fondo. */
export function SilenceArt() {
  return (
    <svg viewBox="0 0 160 90" className="h-auto w-full" role="img" aria-label="Parlante tachado: sin ruido de fondo">
      <path d="M40 36 h12 l16 -13 v44 l-16 -13 h-12 z" style={{ fill: "none", stroke: "var(--fg)", strokeWidth: 2, strokeLinejoin: "round" }} />
      <path d="M78 34 q8 11 0 22 M86 28 q14 17 0 34" style={{ fill: "none", stroke: "var(--muted)", strokeWidth: 2 }} />
      <line x1="34" y1="74" x2="98" y2="16" style={{ stroke: "var(--bad)" }} strokeWidth="2.5" strokeLinecap="round" />
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={112 + i * 7}
          y={66 - (i < 2 ? 6 + i * 4 : 4)}
          width="4"
          height={i < 2 ? 6 + i * 4 : 4}
          rx="1"
          style={{ fill: i < 2 ? "var(--ok)" : "var(--line-strong)" }}
        />
      ))}
    </svg>
  );
}

/** Celular a ~30 cm del punto de golpe. */
export function PhoneArt() {
  return (
    <svg viewBox="0 0 160 90" className="h-auto w-full" role="img" aria-label="Celular a unos 30 centímetros del punto de golpe">
      <rect x="10" y="76" width="140" height="6" rx="1" style={tile} />
      <circle cx="52" cy="76" r="3" style={{ fill: "var(--accent)" }} />
      <ellipse cx="52" cy="76" rx="12" ry="3.5" className="animate-ping-slow" style={{ ...center, fill: "none", stroke: "var(--accent)", strokeWidth: 1.5 }} />
      <rect x="104" y="12" width="22" height="40" rx="4" style={{ fill: "var(--surface-2)", stroke: "var(--fg)", strokeWidth: 1.6 }} />
      <circle cx="115" cy="47" r="1.6" style={{ fill: "var(--fg)" }} />
      <line x1="110" y1="54" x2="58" y2="73" style={{ stroke: "var(--muted)" }} strokeWidth="1.4" strokeDasharray="3 3" />
      <text x="46" y="56" className="font-mono" fontSize="9" style={{ fill: "var(--fg)" }}>
        ~30 cm
      </text>
    </svg>
  );
}

/** La misma herramienta y la misma fuerza en toda la inspección. */
export function SameArt() {
  const rod = (x: number) => (
    <g>
      <line x1={x} y1="70" x2={x + 30} y2="20" style={steel} strokeWidth="3.5" strokeLinecap="round" />
      <circle cx={x + 32} cy="17" r="5" style={{ fill: "var(--fg)" }} />
      <line x1={x - 2} y1="73" x2={x + 8} y2="57" style={{ stroke: "var(--accent)" }} strokeWidth="8" strokeLinecap="round" />
    </g>
  );
  return (
    <svg viewBox="0 0 160 90" className="h-auto w-full" role="img" aria-label="La misma herramienta en la calibración y en todo el recorrido">
      {rod(28)}
      <path d="M74 40 h14 M74 50 h14" style={{ stroke: "var(--fg)" }} strokeWidth="2.5" strokeLinecap="round" />
      {rod(102)}
    </svg>
  );
}

/** Dónde golpear: al centro sí, en la junta no. */
export function WhereArt({ ok }: { ok: boolean }) {
  return (
    <svg viewBox="0 0 160 100" className="h-auto w-full" role="img" aria-label={ok ? "Golpe al centro de la loseta" : "Golpe sobre la junta, entre dos losetas"}>
      {ok ? (
        <>
          <rect x="40" y="10" width="80" height="80" rx="2" style={tile} />
          <path d="M80 34 v12 M80 54 v12 M56 50 h12 M92 50 h12" style={{ stroke: "var(--muted)" }} strokeWidth="1.2" />
          <circle cx="80" cy="50" r="5" style={{ fill: "var(--accent)" }} />
          <circle cx="80" cy="50" r="12" className="animate-ping-slow" style={{ ...center, fill: "none", stroke: "var(--accent)", strokeWidth: 1.5 }} />
        </>
      ) : (
        <>
          <rect x="12" y="10" width="64" height="80" rx="2" style={tile} />
          <rect x="84" y="10" width="64" height="80" rx="2" style={tile} />
          <circle cx="80" cy="50" r="5" style={{ fill: "var(--bad)" }} />
          <path d="M72 30 l16 16 M88 30 l-16 16" style={{ stroke: "var(--bad)" }} strokeWidth="2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

/** Tres golpes separados ~medio segundo, con la misma fuerza. */
export function ThreeHitsArt() {
  const spike = (x: number, delay: number) => (
    <g className="animate-spike" style={{ ...center, animationDelay: `${delay}s` }}>
      {Array.from({ length: 12 }, (_, i) => {
        const h = 34 * Math.exp(-i / 3.2);
        return <line key={i} x1={x + i * 3} y1={52 - h} x2={x + i * 3} y2={52 + h} style={{ stroke: "var(--accent)" }} strokeWidth="1.6" strokeLinecap="round" />;
      })}
    </g>
  );
  return (
    <svg viewBox="0 0 320 110" className="h-auto w-full" role="img" aria-label="Tres golpes iguales, separados medio segundo">
      <line x1="10" y1="52" x2="310" y2="52" style={{ stroke: "var(--line-strong)" }} strokeWidth="1" />
      {spike(42, 0)}
      {spike(142, 0.5)}
      {spike(242, 1)}
      {[42, 142, 242].map((x, i) => (
        <text key={x} x={x + 16} y="104" textAnchor="middle" className="font-mono" fontSize="11" style={{ fill: "var(--fg)" }}>
          {i + 1}
        </text>
      ))}
      {[108, 208].map((x) => (
        <g key={x}>
          <path d={`M${x - 26} 92 q26 -10 52 0`} style={{ fill: "none", stroke: "var(--muted)" }} strokeWidth="1" strokeDasharray="2 3" />
          <text x={x} y="84" textAnchor="middle" className="font-mono" fontSize="9" style={{ fill: "var(--muted)" }}>
            ½ s
          </text>
        </g>
      ))}
    </svg>
  );
}

/** Recorrido en zigzag por filas; las losetas que no se pueden golpear se saltan. */
export function ZigzagArt() {
  const cols = 6;
  const rows = 4;
  const size = 36;
  const gap = 3;
  const o = 14;
  const na = new Set(["0,5", "3,1"]);
  const centerOf = (r: number, c: number) => [o + c * (size + gap) + size / 2, o + r * (size + gap) + size / 2];
  const pts: number[][] = [];
  for (let r = 0; r < rows; r++)
    for (let k = 0; k < cols; k++) {
      const c = r % 2 === 0 ? k : cols - 1 - k;
      if (!na.has(`${r},${c}`)) pts.push(centerOf(r, c));
    }
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join(" ");
  return (
    <svg viewBox="0 0 264 178" className="h-auto w-full" role="img" aria-label="Recorrido en zigzag por filas, saltando las losetas que no aplican">
      <defs>
        <pattern id="na-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="6" style={{ stroke: "var(--line-strong)" }} strokeWidth="2" />
        </pattern>
      </defs>
      {Array.from({ length: rows }, (_, r) =>
        Array.from({ length: cols }, (_, c) => {
          const x = o + c * (size + gap);
          const y = o + r * (size + gap);
          const skip = na.has(`${r},${c}`);
          return <rect key={`${r}${c}`} x={x} y={y} width={size} height={size} rx="2" style={skip ? { fill: "url(#na-hatch)", stroke: "var(--line-strong)" } : { ...tile, strokeWidth: 0.8 }} />;
        }),
      )}
      <path d={d} pathLength={1} className="animate-draw" style={{ fill: "none", stroke: "var(--accent)", strokeWidth: 3, strokeLinecap: "round", strokeLinejoin: "round", strokeDasharray: 1 }} />
      <circle cx={pts[0][0]} cy={pts[0][1]} r="5" style={{ fill: "var(--accent)" }} />
    </svg>
  );
}

/** Golpeo de esquinas: cuando la app lo pide, 3 golpes cerca de cada esquina. */
export function CornersArt() {
  const pts = [
    [36, 36],
    [104, 36],
    [104, 104],
    [36, 104],
  ];
  return (
    <svg viewBox="0 0 140 140" className="h-auto w-full" role="img" aria-label="Golpes cerca de las cuatro esquinas de la loseta">
      <rect x="18" y="18" width="104" height="104" rx="2" style={tile} />
      <circle cx="70" cy="70" r="3" style={{ fill: "var(--line-strong)" }} />
      {pts.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="7" className="animate-pulse-dot" style={{ ...center, fill: "var(--accent)", animationDelay: `${i * 0.4}s` }} />
      ))}
    </svg>
  );
}
