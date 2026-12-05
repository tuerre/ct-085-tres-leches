/**
 * Espectros superpuestos (eje de frecuencia logarítmico): la loseta frente a
 * la referencia firme (y la hueca, si existe). Cada curva lleva un trazo
 * distinto (continuo, tenue, discontinuo) para no depender solo del color.
 */
import type { Spectrum } from "@/lib/types";

interface Props {
  tile: Spectrum;
  firm?: Spectrum;
  hollow?: Spectrum;
  height?: number;
}

const W = 320;
const FLOOR = -60;
const TICKS = [100, 250, 500, 1000, 2000, 4000, 8000];

export function SpectrumCompare({ tile, firm, hollow, height = 140 }: Props) {
  const fMin = tile.hz[0];
  const fMax = tile.hz[tile.hz.length - 1];
  const x = (hz: number) => (Math.log(hz / fMin) / Math.log(fMax / fMin)) * W;
  // 0 dB arriba, FLOOR dB abajo (deja 14 px para las etiquetas del eje).
  const y = (db: number) => 2 + (Math.max(0, -Math.max(FLOOR, db)) / -FLOOR) * (height - 16);
  const path = (s: Spectrum) => s.hz.map((hz, i) => `${i ? "L" : "M"}${x(hz).toFixed(1)},${y(s.db[i]).toFixed(1)}`).join(" ");

  return (
    <figure className="flex flex-col gap-2">
      <svg
        viewBox={`0 0 ${W} ${height}`}
        className="h-auto w-full"
        role="img"
        aria-label="Espectro de la loseta comparado con las referencias"
      >
        {TICKS.filter((t) => t >= fMin && t <= fMax).map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={0} y2={height - 12} stroke="rgba(255,255,255,0.06)" />
            <text x={x(t)} y={height - 2} textAnchor="middle" className="fill-dim font-mono" fontSize="8">
              {t >= 1000 ? `${t / 1000}k` : t}
            </text>
          </g>
        ))}
        {hollow && <path d={path(hollow)} fill="none" stroke="var(--color-bad)" strokeOpacity={0.8} strokeDasharray="4 3" strokeWidth={1.2} />}
        {firm && <path d={path(firm)} fill="none" stroke="var(--color-fg)" strokeOpacity={0.45} strokeWidth={1.2} />}
        <path d={path(tile)} fill="none" stroke="var(--color-accent)" strokeWidth={1.6} />
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="h-0.5 w-4 bg-accent" />
          Loseta
        </span>
        {firm && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="h-0.5 w-4 bg-fg/45" />
            Ref. firme
          </span>
        )}
        {hollow && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="h-0 w-4 border-t border-dashed border-bad" />
            Ref. hueca
          </span>
        )}
        <span className="ml-auto normal-case tracking-normal">Hz · 0 a {FLOOR} dB</span>
      </figcaption>
    </figure>
  );
}
