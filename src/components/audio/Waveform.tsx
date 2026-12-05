"use client";
/** Forma de onda simple en SVG (máx./mín. por columna). Se puede superponer una referencia. */
interface Props {
  samples: Float32Array;
  reference?: Float32Array;
  height?: number;
  /** Normaliza cada señal a su pico para comparar forma, no fuerza del golpe. */
  normalize?: boolean;
  label?: string;
  /** Color CSS de la señal principal (por defecto el acento del tema). */
  color?: string;
}

const COLS = 160;

function envelope(samples: Float32Array, normalize: boolean) {
  let peak = 1;
  if (normalize) {
    peak = 0;
    for (let i = 0; i < samples.length; i++) peak = Math.max(peak, Math.abs(samples[i]));
    peak = peak || 1;
  }
  const step = Math.max(1, Math.floor(samples.length / COLS));
  const cols: Array<[number, number]> = [];
  for (let c = 0; c < COLS; c++) {
    let mn = 0;
    let mx = 0;
    for (let i = c * step; i < Math.min(samples.length, (c + 1) * step); i++) {
      if (samples[i] < mn) mn = samples[i];
      if (samples[i] > mx) mx = samples[i];
    }
    cols.push([mn / peak, mx / peak]);
  }
  return cols;
}

function toPath(cols: Array<[number, number]>, h: number) {
  const mid = h / 2;
  const top = cols.map(([, mx], i) => `${i},${(mid - mx * mid * 0.95).toFixed(1)}`);
  const bottom = cols
    .map(([mn], i) => `${i},${(mid - mn * mid * 0.95).toFixed(1)}`)
    .reverse();
  return `M${top.join(" L")} L${bottom.join(" L")} Z`;
}

export function Waveform({ samples, reference, height = 72, normalize = true, label, color = "var(--accent)" }: Props) {
  return (
    <svg
      viewBox={`0 0 ${COLS} ${height}`}
      preserveAspectRatio="none"
      className="h-auto w-full"
      style={{ height }}
      role="img"
      aria-label={label ?? "Forma de onda del golpe"}
    >
      <line x1="0" x2={COLS} y1={height / 2} y2={height / 2} style={{ stroke: "var(--line)" }} />
      {reference && <path d={toPath(envelope(reference, normalize), height)} style={{ fill: "var(--fg)", fillOpacity: 0.2 }} />}
      <path d={toPath(envelope(samples, normalize), height)} style={{ fill: color, fillOpacity: 0.8 }} />
    </svg>
  );
}
