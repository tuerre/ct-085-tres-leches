import { Hero } from "@/components/home/Hero";
import { HeroFloor } from "@/components/home/HeroFloor";
import { ObraStory } from "@/components/home/ObraStory";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/kit";
import { LIMITS } from "@/components/ui/LimitsNote";

const STEPS = [
  {
    n: "01",
    title: "Calibra",
    body: "Golpea 5 veces una loseta que sabes firme. Esa es la referencia: así suena un buen pegado en esta obra.",
  },
  {
    n: "02",
    title: "Golpea",
    body: "Tres golpes por loseta. El navegador mide frecuencia, timbre y cuánto tarda el sonido en apagarse.",
  },
  {
    n: "03",
    title: "Decide",
    body: "Un mapa marca lo que suena distinto. Escuchas, comparas, confirmas o descartas. La decisión es tuya.",
  },
] as const;

/** Contenedor común de las secciones (ancho máximo y márgenes). */
function Wrap({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`mx-auto w-full max-w-7xl px-4 sm:px-6 ${className}`}>{children}</div>;
}

export default function Home() {
  return (
    <>
      <Hero />
      <ObraStory />

      {/* ---------- Problema ---------- */}
      <section className="py-24 sm:py-32">
        <Wrap className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <Eyebrow className="self-start lg:sticky lg:top-24" index="01">
            El problema
          </Eyebrow>
          <div className="flex flex-col gap-12">
            <p className="max-w-4xl font-serif text-[clamp(2rem,4.8vw,3.8rem)] font-light leading-[1.05] tracking-[-0.03em]">
              Una cerámica despegada <span className="text-muted">no se ve.</span> Se oye. Y cuando se rompe o se
              desprende, <span className="text-muted">ya es tarde.</span>
            </p>
            <div className="grid gap-3 sm:grid-cols-3">
              {[
                ["Depende del oído", "La inspección por golpeteo varía según la experiencia de cada persona."],
                ["No queda registro", "Rara vez se anota qué loseta sonó raro, ni cómo sonó."],
                ["Se descubre tarde", "Los huecos aparecen cuando la loseta ya se rajó o se soltó."],
              ].map(([t, b]) => (
                <div key={t} className="rounded-2xl border border-line bg-surface/60 p-6">
                  <p className="text-lg font-medium tracking-[-0.02em]">{t}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{b}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted">
              Para quien recibe una vivienda, maestros de obra, supervisores e inspectores de acabados.
            </p>
          </div>
        </Wrap>
      </section>

      {/* ---------- Del golpe al mapa ---------- */}
      <section className="border-t border-line py-24 sm:py-32">
        <Wrap className="grid gap-12 lg:grid-cols-[1fr_1.1fr] lg:items-center">
          <div className="flex flex-col gap-6">
            <Eyebrow index="02">Del golpe al mapa</Eyebrow>
            <h2 className="display text-[clamp(2.6rem,6vw,4.8rem)]">
              Cada loseta,
              <br />
              <span className="text-gradient">un resultado.</span>
            </h2>
            <p className="max-w-md text-[15px] leading-relaxed text-muted">
              El recorrido va en zigzag, loseta por loseta. Lo que suena distinto se marca con icono y texto, no solo
              con color, y cada resultado se puede abrir para ver de dónde sale y escucharlo.
            </p>
            <ButtonLink href="/demo" variant="secondary" className="self-start sm:min-w-56">
              Ver un reporte de muestra
            </ButtonLink>
          </div>
          <HeroFloor />
        </Wrap>
      </section>

      {/* ---------- Cómo funciona ---------- */}
      <section className="dot-grid border-t border-line py-24 sm:py-32">
        <Wrap>
          <div className="mb-12 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-col gap-5">
              <Eyebrow index="03">Cómo funciona</Eyebrow>
              <h2 className="display text-[clamp(2.6rem,6vw,4.8rem)]">
                Tres pasos.
                <br />
                <span className="text-gradient">Un mapa.</span>
              </h2>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Sin equipos especiales: un celular y una varilla (o el mango de un destornillador). Sin cuentas ni datos
              personales.
            </p>
          </div>
          <ol className="grid gap-3 md:grid-cols-3">
            {STEPS.map((s) => (
              <li
                key={s.n}
                className="flex min-h-64 flex-col justify-between rounded-2xl border border-line bg-surface/60 p-6 transition-colors hover:border-line-strong"
              >
                <span className="tnum inline-flex h-9 w-9 items-center justify-center rounded-full border border-accent/40 bg-accent/10 font-mono text-xs text-accent">{s.n}</span>
                <div>
                  <h3 className="font-serif text-4xl font-light tracking-[-0.03em]">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </Wrap>
      </section>

      {/* ---------- Señal vs IA ---------- */}
      <section className="border-t border-line py-24 sm:py-32">
        <Wrap className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <Eyebrow className="self-start lg:sticky lg:top-24" index="04">
            Quién hace qué
          </Eyebrow>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface/60 p-6">
              <span className="eyebrow !text-fg">Análisis de señal</span>
              <p className="text-2xl font-medium leading-tight tracking-[-0.03em]">
                Clasifica. Mide, compara y siempre da el mismo resultado.
              </p>
              <ul className="mt-auto flex flex-col gap-1.5 text-sm text-muted">
                <li>Frecuencia dominante y centroide</li>
                <li>Energía por bandas y timbre (MFCC)</li>
                <li>Tiempo de decaimiento</li>
                <li>Distancia a la referencia en desviaciones</li>
              </ul>
            </div>
            <div className="flex flex-col gap-4 rounded-2xl border border-line bg-surface/60 p-6">
              <span className="eyebrow !text-accent">Asistente IA</span>
              <p className="text-2xl font-medium leading-tight tracking-[-0.03em]">
                Investiga. Prioriza y pide volver a golpear donde tiene dudas.
              </p>
              <ul className="mt-auto flex flex-col gap-1.5 text-sm text-muted">
                <li>Lee el mapa y las métricas ya medidas</li>
                <li>Prioriza las zonas contiguas sospechosas</li>
                <li>Pide repetir o golpear esquinas y reevalúa</li>
                <li>Un verificador quita cifras inventadas y la palabra «seguro»</li>
              </ul>
            </div>
          </div>
        </Wrap>
      </section>

      {/* ---------- Límites ---------- */}
      <section className="border-t border-line py-24 sm:py-32">
        <Wrap className="grid gap-10 lg:grid-cols-[240px_1fr]">
          <Eyebrow className="self-start lg:sticky lg:top-24" index="05">
            Límites
          </Eyebrow>
          <ol className="border-t border-line">
            {LIMITS.map((l, i) => (
              <li
                key={l}
                className="grid grid-cols-[3rem_1fr] border-b border-line py-5 text-lg leading-snug tracking-[-0.01em] sm:text-xl"
              >
                <span className="tnum pt-1 font-mono text-xs text-muted">{String(i + 1).padStart(2, "0")}</span>
                <span>{l}</span>
              </li>
            ))}
          </ol>
        </Wrap>
      </section>

      {/* ---------- Cierre ---------- */}
      <section className="border-t border-line py-24 sm:py-32">
        <Wrap>
          <div className="relative overflow-hidden rounded-3xl border border-line bg-surface/60 px-6 py-16 sm:px-12 sm:py-20">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{ background: "radial-gradient(50% 80% at 85% 100%, var(--glow), transparent 70%)" }}
            />
            <div className="relative flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
              <h2 className="display text-[clamp(2.8rem,8vw,6.5rem)]">
                Golpea la
                <br />
                <span className="text-gradient">primera loseta.</span>
              </h2>
              <ButtonLink href="/inspeccion" className="lg:min-w-64">
                Iniciar inspección
              </ButtonLink>
            </div>
          </div>
        </Wrap>
      </section>

      <footer className="border-t border-line">
        <Wrap className="flex flex-col gap-2 py-6 sm:flex-row sm:justify-between">
          <span className="text-xs text-muted">Toc Toc · ConstruThon 2026 · Equipo CT-085 Tres Leches</span>
          <span className="text-xs text-muted">Sin cuentas · el audio no sale de tu dispositivo</span>
        </Wrap>
      </footer>
    </>
  );
}
