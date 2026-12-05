import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/kit";
import {
  CornersArt,
  PhoneArt,
  SameArt,
  SilenceArt,
  StrikeArt,
  ThreeHitsArt,
  ToolArt,
  WhereArt,
  ZigzagArt,
} from "@/components/guia/Illustrations";
import { SoundCompare } from "@/components/guia/SoundCompare";

export const metadata: Metadata = {
  title: "Cómo golpear · Toc Toc",
  description: "Guía visual: qué herramienta usar y cómo golpear cada loseta para que Toc Toc la escuche bien.",
};

/**
 * Guía de golpeo: más dibujo que texto. Cada paso es una ilustración animada
 * con una frase. Lo que dice coincide con lo que la app pide en la inspección
 * (calibrar con la misma herramienta, 3 golpes al centro, zigzag, esquinas).
 */
export default function Page() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-24 px-4 py-12 sm:gap-32 sm:px-6 sm:py-16">
      <header className="flex flex-col gap-6">
        <Eyebrow>Guía de golpeo</Eyebrow>
        <h1 className="display text-[clamp(3rem,9vw,7rem)]">
          Cómo golpear
          <br />
          <span className="text-gradient">una loseta.</span>
        </h1>
        <p className="max-w-md text-[15px] leading-relaxed text-muted sm:text-base">
          Un buen golpe vale más que cualquier algoritmo. Seis pasos, dos minutos.
        </p>
        <nav aria-label="Pasos de la guía" className="flex flex-wrap gap-2">
          {STEPS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className="rounded-full border border-line-strong px-3 py-1.5 text-xs text-muted transition-colors hover:border-fg/50 hover:text-fg"
            >
              <span className="tnum mr-1.5 font-mono text-accent">{s.n}</span>
              {s.title}
            </a>
          ))}
        </nav>
      </header>

      <Step {...STEPS[0]}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card art={<ToolArt kind="varilla" />} verdict="best" title="Varilla con punta de bola" body="Suena claro y siempre igual." />
          <Card art={<ToolArt kind="destornillador" />} verdict="ok" title="Mango de destornillador" body="Lo que tienes en casa. Golpea con el mango." />
          <Card art={<ToolArt kind="martillo" />} verdict="no" title="Martillo de acero" body="Puede despostillar el esmalte." />
          <Card art={<ToolArt kind="nudillos" />} verdict="no" title="Nudillos o dedos" body="Muy suave: se pierde en el ruido." />
        </div>
      </Step>

      <Step {...STEPS[1]}>
        <div className="grid gap-3 md:grid-cols-3">
          <Card art={<SilenceArt />} title="Silencio" body="Apaga radio y ventiladores. La app mide el ruido antes de empezar." />
          <Card art={<PhoneArt />} title="Celular a ~30 cm" body="Siempre en la misma mano y a la misma distancia." />
          <Card art={<SameArt />} title="Misma herramienta" body="La de la calibración, en todo el recorrido." />
        </div>
      </Step>

      <Step {...STEPS[2]}>
        <div className="grid gap-3 lg:grid-cols-2">
          <Card big art={<StrikeArt variant="tap" />} verdict="ok" title="Seco, que rebote" body="Un golpe corto de muñeca. Deja que la varilla salte." />
          <Card big art={<StrikeArt variant="press" />} verdict="no" title="Apoyado o arrastrado" body="Si la varilla se queda encima, apaga el sonido." />
          <Card art={<WhereArt ok />} verdict="ok" title="Al centro" body="El mismo punto en cada loseta." />
          <Card art={<WhereArt ok={false} />} verdict="no" title="En la junta" body="La junta suena distinto aunque la loseta esté bien." />
        </div>
      </Step>

      <Step {...STEPS[3]}>
        <Card big art={<ThreeHitsArt />} title="Uno, dos, tres" body="Con la misma fuerza. Si los golpes se contradicen, la app te pide repetir." />
      </Step>

      <Step {...STEPS[4]}>
        <div className="grid gap-3 md:grid-cols-[1.6fr_1fr]">
          <Card
            big
            art={<ZigzagArt />}
            title="En zigzag, fila por fila"
            body="La app te marca la siguiente. Lo que no se puede golpear (inodoro, desagüe) va como «no aplica»."
          />
          <Card art={<CornersArt />} title="Las esquinas, si te lo pide" body="Una loseta puede estar suelta solo en un borde." />
        </div>
      </Step>

      <Step {...STEPS[5]}>
        <SoundCompare />
      </Step>

      <section className="relative overflow-hidden rounded-3xl border border-line bg-surface/60 px-6 py-14 sm:px-12 sm:py-16">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ background: "radial-gradient(50% 80% at 85% 100%, var(--glow), transparent 70%)" }}
        />
        <div className="relative flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="display text-[clamp(2.4rem,6vw,4.6rem)]">
            Listo.
            <br />
            <span className="text-gradient">A calibrar.</span>
          </h2>
          <div className="flex flex-col gap-2 sm:flex-row">
            <ButtonLink href="/demo" variant="secondary" className="sm:min-w-44">
              Ver la demo
            </ButtonLink>
            <ButtonLink href="/inspeccion" className="sm:min-w-52">
              Iniciar inspección
            </ButtonLink>
          </div>
        </div>
      </section>
    </div>
  );
}

const STEPS = [
  { n: "01", id: "herramienta", title: "La herramienta", lead: "Algo duro y liviano, con punta redonda." },
  { n: "02", id: "antes", title: "Antes de empezar", lead: "Tres cosas que cambian el sonido más que una falla." },
  { n: "03", id: "golpe", title: "El golpe", lead: "Corto, al centro y sin apoyar." },
  { n: "04", id: "tres", title: "Tres golpes por loseta", lead: "Separados medio segundo." },
  { n: "05", id: "recorrido", title: "El recorrido", lead: "Sin saltarte ninguna." },
  { n: "06", id: "escucha", title: "Escucha la diferencia", lead: "Toca y compara. Tu oído también cuenta." },
] as const;

function Step({ n, id, title, lead, children }: { n: string; id: string; title: string; lead: string; children: ReactNode }) {
  return (
    <section id={id} className="flex scroll-mt-24 flex-col gap-8" aria-labelledby={`${id}-t`}>
      <div className="grid gap-3 border-t border-line pt-6 sm:grid-cols-[7rem_1fr] sm:items-baseline">
        <span className="tnum font-mono text-sm text-accent">{n}</span>
        <div className="flex flex-col gap-2">
          <h2 id={`${id}-t`} className="display text-[clamp(2.2rem,5vw,3.8rem)]">
            {title}
          </h2>
          <p className="text-muted">{lead}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const VERDICT = {
  best: { label: "Recomendada", cls: "border-ok/40 bg-ok/10 text-ok", icon: "M3 8.5l3 3 7-7" },
  ok: { label: "Sirve", cls: "border-ok/40 bg-ok/10 text-ok", icon: "M3 8.5l3 3 7-7" },
  no: { label: "Evita", cls: "border-bad/40 bg-bad/10 text-bad", icon: "M4 4l8 8M12 4l-8 8" },
} as const;

function Card({
  art,
  title,
  body,
  verdict,
  big = false,
}: {
  art: ReactNode;
  title: string;
  body: string;
  verdict?: keyof typeof VERDICT;
  big?: boolean;
}) {
  const v = verdict ? VERDICT[verdict] : null;
  return (
    <figure className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface/60">
      <div className={`relative flex items-center justify-center border-b border-line bg-bg/40 ${big ? "px-6 py-8 sm:px-10" : "px-6 py-6"}`}>
        <div className={big ? "w-full max-w-xl" : "w-full max-w-[220px]"}>{art}</div>
        {v && (
          <span className={`absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${v.cls}`}>
            <svg aria-hidden viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d={v.icon} />
            </svg>
            {v.label}
          </span>
        )}
      </div>
      <figcaption className="flex flex-col gap-1 p-5">
        <span className="text-lg font-medium tracking-[-0.02em]">{title}</span>
        <span className="text-sm leading-relaxed text-muted">{body}</span>
      </figcaption>
    </figure>
  );
}
