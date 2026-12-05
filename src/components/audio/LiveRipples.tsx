"use client";
/**
 * Elemento visual propio: "sonar" que reacciona al sonido en vivo.
 *  - Anillo de 72 marcas que se encienden según el nivel (medidor circular).
 *  - Cada golpe lanza una onda concéntrica (color según el resultado).
 *  - Traza inferior tipo sismógrafo con el historial del nivel.
 * Con prefers-reduced-motion no hay ondas expansivas: solo el medidor.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { rgbTriplet, themeColor, useTheme } from "@/hooks/useTheme";

export type PulseTone = "accent" | "ok" | "warn" | "bad";

/** Colores "r, g, b" del tema actual para el canvas (se releen al cambiar de tema). */
function readTones(): Record<PulseTone | "fg", string> {
  return {
    accent: rgbTriplet(themeColor("accent")),
    ok: rgbTriplet(themeColor("ok")),
    warn: rgbTriplet(themeColor("warn")),
    bad: rgbTriplet(themeColor("bad")),
    fg: rgbTriplet(themeColor("fg")),
  };
}

interface Props {
  analyser: AnalyserNode | null;
  /** Cambia este número para lanzar una onda (p. ej. al detectar un golpe). */
  pulse?: number;
  pulseTone?: PulseTone;
  /** Tamaño máximo en px (se adapta al ancho disponible). */
  size?: number;
  label?: string;
  /** Lecturas en las esquinas inferiores. */
  bottomLeft?: ReactNode;
  bottomRight?: ReactNode;
  showTrace?: boolean;
}

interface Ring {
  r: number;
  alpha: number;
  rgb: string;
  width: number;
}

const TICKS = 72;

export function LiveRipples({
  analyser,
  pulse = 0,
  pulseTone = "accent",
  size = 300,
  label,
  bottomLeft,
  bottomRight,
  showTrace = true,
}: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const traceRef = useRef<HTMLCanvasElement>(null);
  const levelText = useRef<HTMLSpanElement>(null);
  const rings = useRef<Ring[]>([]);
  const lastPulse = useRef(pulse);
  const reduced = useReducedMotion();
  const [theme] = useTheme();
  const [px, setPx] = useState(size);

  // Tamaño responsivo: el sonar ocupa el ancho disponible hasta `size`.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setPx(Math.min(size, Math.floor(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [size]);

  useEffect(() => {
    if (pulse !== lastPulse.current) {
      lastPulse.current = pulse;
      const tone = readTones()[pulseTone];
      rings.current.push({ r: px * 0.07, alpha: 1, rgb: tone, width: 2 });
      rings.current.push({ r: px * 0.04, alpha: 0.6, rgb: tone, width: 1 });
    }
  }, [pulse, pulseTone, px]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const trace = traceRef.current;
    // Oculto (p. ej. "hidden md:block" en móvil): ancho 0 → no dibujar ni gastar batería.
    if (!canvas || px < 40) return;
    const ctx = canvas.getContext("2d");
    const tctx = trace?.getContext("2d") ?? null;
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = px * dpr;
    canvas.height = px * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const traceH = 44;
    if (trace && tctx) {
      trace.width = px * dpr;
      trace.height = traceH * dpr;
      tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const TONES = readTones();
    const data = analyser ? new Float32Array(analyser.fftSize) : null;
    const history: number[] = new Array(120).fill(0);
    let level = 0;
    let db = -90;
    let raf = 0;
    let frame = 0;
    const c = px / 2;
    const R = c - 4;

    const draw = () => {
      frame++;
      if (analyser && data) {
        analyser.getFloatTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) sum += data[i] * data[i];
        const rmsVal = Math.sqrt(sum / data.length);
        db = 20 * Math.log10(rmsVal + 1e-9);
        // -70 dB → 0, -10 dB → 1
        const lv = Math.max(0, Math.min(1, (db + 70) / 60));
        level = lv > level ? lv : level * 0.92 + lv * 0.08;
        if (frame % 2 === 0) {
          history.push(lv);
          history.shift();
        }
        if (levelText.current && frame % 6 === 0) levelText.current.textContent = Math.max(db, -90).toFixed(0);
      }

      ctx.clearRect(0, 0, px, px);

      // Cruz de referencia con hueco al centro.
      ctx.strokeStyle = `rgba(${TONES.fg}, 0.08)`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(c - R * 0.86, c);
      ctx.lineTo(c - R * 0.16, c);
      ctx.moveTo(c + R * 0.16, c);
      ctx.lineTo(c + R * 0.86, c);
      ctx.moveTo(c, c - R * 0.86);
      ctx.lineTo(c, c - R * 0.16);
      ctx.moveTo(c, c + R * 0.16);
      ctx.lineTo(c, c + R * 0.86);
      ctx.stroke();

      // Anillos guía punteados.
      ctx.setLineDash([2, 4]);
      for (const k of [0.33, 0.62]) {
        ctx.beginPath();
        ctx.arc(c, c, R * k, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Medidor circular: marcas que se encienden con el nivel.
      const lit = Math.round(level * TICKS);
      for (let i = 0; i < TICKS; i++) {
        const a = -Math.PI / 2 + (i / TICKS) * Math.PI * 2;
        const major = i % 6 === 0;
        const len = major ? 9 : 4;
        const on = i < lit;
        ctx.strokeStyle = on ? `rgba(${TONES.accent}, ${0.45 + 0.55 * (i / TICKS)})` : `rgba(${TONES.fg}, 0.18)`;
        ctx.lineWidth = major ? 1.4 : 1;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * (R - len), c + Math.sin(a) * (R - len));
        ctx.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R);
        ctx.stroke();
      }

      if (reduced) {
        ctx.strokeStyle = `rgba(${TONES.accent}, 0.85)`;
        ctx.lineWidth = 1 + level * 8;
        ctx.beginPath();
        ctx.arc(c, c, R * 0.45, 0, Math.PI * 2);
        ctx.stroke();
        rings.current = [];
      } else {
        rings.current = rings.current.filter((ring) => ring.alpha > 0.02 && ring.r < R - 10);
        for (const ring of rings.current) {
          ctx.strokeStyle = `rgba(${ring.rgb}, ${ring.alpha})`;
          ctx.lineWidth = ring.width;
          ctx.beginPath();
          ctx.arc(c, c, ring.r, 0, Math.PI * 2);
          ctx.stroke();
          ring.r += px * 0.0075;
          ring.alpha *= 0.968;
        }
      }

      // Núcleo.
      const core = px * 0.018 + level * px * 0.07;
      const grad = ctx.createRadialGradient(c, c, 0, c, c, core * 2.2);
      grad.addColorStop(0, `rgba(${TONES.accent}, 0.55)`);
      grad.addColorStop(1, `rgba(${TONES.accent}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(c, c, core * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgb(${TONES.fg})`;
      ctx.beginPath();
      ctx.arc(c, c, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Traza tipo sismógrafo.
      if (tctx) {
        tctx.clearRect(0, 0, px, traceH);
        tctx.strokeStyle = `rgba(${TONES.fg}, 0.1)`;
        tctx.beginPath();
        tctx.moveTo(0, traceH - 0.5);
        tctx.lineTo(px, traceH - 0.5);
        tctx.stroke();
        tctx.strokeStyle = `rgba(${TONES.accent}, 0.9)`;
        tctx.lineWidth = 1.2;
        tctx.beginPath();
        history.forEach((v, i) => {
          const x = (i / (history.length - 1)) * px;
          const y = traceH - 2 - v * (traceH - 6);
          if (i === 0) tctx.moveTo(x, y);
          else tctx.lineTo(x, y);
        });
        tctx.stroke();
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [analyser, px, reduced, theme]);

  return (
    <div ref={wrapRef} className="w-full">
      <div className="relative mx-auto" style={{ width: px }}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label={label ?? "Sonar: ondas que reaccionan al sonido del micrófono"}
          style={{ width: px, height: px }}
          className="block"
        />
        <div className="pointer-events-none absolute left-0 top-0">
          <span className="eyebrow !text-[10px]">Nivel</span>
          <p className="tnum font-mono text-sm text-fg">
            <span ref={levelText}>—</span> <span className="text-[10px] text-muted">dBFS</span>
          </p>
        </div>
        <div className="pointer-events-none absolute right-0 top-0 text-right">
          <span className="eyebrow !text-[10px]">Muestreo</span>
          <p className="tnum font-mono text-sm text-fg">
            {analyser ? (analyser.context.sampleRate / 1000).toFixed(1) : "—"}{" "}
            <span className="text-[10px] text-muted">kHz</span>
          </p>
        </div>
        {bottomLeft && <div className="pointer-events-none absolute bottom-0 left-0">{bottomLeft}</div>}
        {bottomRight && <div className="pointer-events-none absolute bottom-0 right-0 text-right">{bottomRight}</div>}
      </div>
      {showTrace && (
        <canvas ref={traceRef} aria-hidden style={{ width: px, height: 44 }} className="mx-auto mt-3 block" />
      )}
    </div>
  );
}
