import { HeroFloor } from "@/components/home/HeroFloor";
import { FloorSection } from "@/components/home/FloorSection";
import { ButtonLink } from "@/components/ui/Button";
import { Corners, Eyebrow, Readout } from "@/components/ui/kit";
import { LIMITS } from "@/components/ui/LimitsNote";

const STEPS = [
  {
    n: "01",
    title: "Calibra",
    body: "Golpea 5 veces una loseta que sabes firme. Esa es la referencia: así suena un buen pegado en esta obra.",
    art: "calibrar",
  },
  {
    n: "02",
    title: "Golpea",
    body: "Tres golpes por loseta. El navegador mide frecuencia, timbre y cuánto tarda el sonido en apagarse.",
    art: "golpear",
  },
  {
    n: "03",
    title: "Decide",
    body: "Un mapa marca lo que suena distinto. Escuchas, comparas, confirmas o descartas. La decisión es tuya.",
    art: "mapa",
  },
] as const;

export default function Home() {
  return (
    <>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden px-4 pb-16 pt-10 sm:px-8 sm:pt-14">
        <div className="dot-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(ellipse_at_70%_40%,black,transparent_70%)]" />
        <div className="relative flex items-start justify-between">
          <Eyebrow index="001">Inspección acústica de cerámicas</Eyebrow>
          <span className="eyebrow hidden sm:block">ConstruThon 2026 · CT-085</span>
        </div>

        <div className="relative mt-10 grid gap-12 lg:grid-cols-[1.05fr_1fr] lg:items-end">
          <div className="flex flex-col gap-8">
            <h1 className="display text-[clamp(5.2rem,19vw,12.5rem)] leading-[0.82]">
              Toc.
              <br />
              Toc<span className="text-accent">.</span>
            </h1>
            <p className="max-w-md text-[clamp(1.4rem,3.2vw,2rem)] font-medium leading-[1.12] tracking-[-0.03em]">
              Escucha lo que la vista no ve: losetas despegadas o con huecos debajo.
            </p>
            <p className="max-w-md text-[15px] leading-relaxed text-muted">
              Golpea cada loseta. El navegador escucha, compara el sonido con una loseta firme de referencia y arma un
              mapa de zonas sospechosas con un reporte verificable.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <ButtonLink href="/inspeccion" className="sm:min-w-56">
                Iniciar inspección
              </ButtonLink>
              <ButtonLink href="/demo" variant="secondary" className="sm:min-w-48">
                Ver demo
              </ButtonLink>
            </div>
          </div>
          <HeroFloor />
        </div>
      </section>

      {/* ---------- Franja de lecturas ---------- */}
      <section className="grid grid-cols-2 border-y border-line lg:grid-cols-4">
        {[
          ["Método", "Análisis de señal", "medible y repetible"],
          ["Procesamiento", "En tu dispositivo", "el audio no se sube"],
          ["Agente IA", "Explica y prioriza", "no inventa mediciones"],
          ["Decisión", "Siempre tuya", "confirmas o descartas"],
        ].map(([k, v, h], i) => (
          <div key={k} className={`px-4 py-6 sm:px-8 ${i % 2 ? "border-l border-line" : ""} ${i === 2 ? "border-t border-line lg:border-l lg:border-t-0" : ""} ${i === 3 ? "border-t lg:border-t-0" : ""}`}>
            <Readout label={k} value={v} className="[&>span:last-child]:font-sans [&>span:last-child]:text-xl [&>span:last-child]:tracking-[-0.02em]" />
            <p className="mt-2 font-mono text-[11px] text-dim">{h}</p>
          </div>
        ))}
      </section>

      {/* ---------- Problema ---------- */}
      <section className="grid gap-10 px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[220px_1fr]">
        <Eyebrow className="self-start lg:sticky lg:top-24" index="01">El problema</Eyebrow>
        <div className="flex flex-col gap-10">
          <p className="max-w-3xl text-[clamp(1.8rem,4.4vw,3.4rem)] font-medium leading-[1.04] tracking-[-0.04em]">
            Una cerámica despegada <span className="text-muted">no se ve.</span> Se oye. Y cuando se rompe o se
            desprende, <span className="text-muted">ya es tarde.</span>
          </p>
          <div className="grid gap-px border border-line bg-line sm:grid-cols-3">
            {[
              ["Depende del oído", "La inspección por golpeteo varía según la experiencia de cada persona."],
              ["No queda registro", "Rara vez se anota qué loseta sonó raro, ni cómo sonó."],
              ["Se descubre tarde", "Los huecos aparecen cuando la loseta ya se rajó o se soltó."],
            ].map(([t, b]) => (
              <div key={t} className="bg-bg p-5">
                <p className="text-lg font-medium tracking-[-0.02em]">{t}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{b}</p>
              </div>
            ))}
          </div>
          <p className="eyebrow">Para quien recibe una vivienda · maestros de obra · supervisores · inspectores de acabados</p>
        </div>
      </section>

      {/* ---------- Debajo de la loseta (corte 3D) ---------- */}
      <section className="grid gap-10 border-t border-line px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[220px_1fr]">
        <Eyebrow className="self-start lg:sticky lg:top-24" index="02">Debajo de la loseta</Eyebrow>
        <div className="flex flex-col gap-8">
          <p className="max-w-3xl text-[clamp(1.6rem,3.6vw,2.6rem)] font-medium leading-[1.08] tracking-[-0.035em]">
            Cuando falta pegamento, la loseta vibra sobre aire. <span className="text-muted">Suena más grave y tarda más en apagarse:</span> como un tambor.
          </p>
          <FloorSection />
          <div className="grid gap-px border border-line bg-line sm:grid-cols-2">
            <div className="bg-bg p-5">
              <p className="eyebrow !text-fg">Loseta firme</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">Golpe seco y corto: la energía pasa al contrapiso. Más agudos, decaimiento rápido.</p>
            </div>
            <div className="bg-bg p-5">
              <p className="eyebrow !text-accent">Loseta con vacío</p>
              <p className="mt-2 text-sm leading-relaxed text-muted">Resuena: más energía en graves y un sonido que dura más. Eso es lo que Toc Toc mide.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Cómo funciona ---------- */}
      <section className="border-t border-line px-4 py-20 sm:px-8 sm:py-28">
        <div className="mb-12 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col gap-4">
            <Eyebrow index="03">Cómo funciona</Eyebrow>
            <h2 className="display text-[clamp(2.6rem,6vw,4.5rem)]">
              Tres pasos.
              <br />
              <span className="text-muted">Un mapa.</span>
            </h2>
          </div>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Sin equipos especiales: un celular y una varilla (o el mango de un destornillador). Sin cuentas ni datos
            personales.
          </p>
        </div>
        <ol className="grid gap-px border border-line bg-line md:grid-cols-3">
          {STEPS.map((s) => (
            <li key={s.n} className="relative flex flex-col gap-6 bg-bg p-6">
              <div className="flex items-baseline justify-between">
                <span className="tnum font-mono text-sm text-accent">{s.n}</span>
                <span className="eyebrow">Paso</span>
              </div>
              <StepArt kind={s.art} />
              <div>
                <h3 className="text-3xl font-semibold tracking-[-0.04em]">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Señal vs IA ---------- */}
      <section className="grid gap-10 border-t border-line px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[220px_1fr]">
        <Eyebrow className="self-start lg:sticky lg:top-24" index="04">Quién hace qué</Eyebrow>
        <div className="grid gap-px border border-line bg-line md:grid-cols-2">
          <div className="flex flex-col gap-4 bg-bg p-6">
            <span className="eyebrow !text-fg">Análisis de señal</span>
            <p className="text-2xl font-medium leading-tight tracking-[-0.03em]">Clasifica. Mide, compara, y siempre da el mismo resultado.</p>
            <ul className="mt-auto flex flex-col gap-1.5 font-mono text-xs text-muted">
              <li>→ frecuencia dominante · centroide</li>
              <li>→ energía por bandas · MFCC</li>
              <li>→ tiempo de decaimiento</li>
              <li>→ distancia a la referencia en desviaciones</li>
            </ul>
          </div>
          <div className="flex flex-col gap-4 bg-bg p-6">
            <span className="eyebrow !text-accent">Agente IA</span>
            <p className="text-2xl font-medium leading-tight tracking-[-0.03em]">Explica. Detecta patrones, prioriza y redacta el reporte.</p>
            <ul className="mt-auto flex flex-col gap-1.5 font-mono text-xs text-muted">
              <li>→ lee el mapa y las métricas medidas</li>
              <li>→ agrupa losetas sospechosas contiguas</li>
              <li>→ cita loseta y valor en cada afirmación</li>
              <li>→ no inventa mediciones ni declara «seguro»</li>
            </ul>
          </div>
        </div>
      </section>

      {/* ---------- Límites ---------- */}
      <section className="grid gap-10 border-t border-line px-4 py-20 sm:px-8 sm:py-28 lg:grid-cols-[220px_1fr]">
        <Eyebrow className="self-start lg:sticky lg:top-24" index="05">Límites</Eyebrow>
        <ol className="border-t border-line">
          {LIMITS.map((l, i) => (
            <li key={l} className="grid grid-cols-[3rem_1fr] border-b border-line py-5 text-lg leading-snug tracking-[-0.01em] sm:text-xl">
              <span className="tnum pt-1 font-mono text-xs text-dim">{String(i + 1).padStart(2, "0")}</span>
              <span>{l}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Cierre ---------- */}
      <section className="relative border-t border-line px-4 py-24 sm:px-8 sm:py-32">
        <Corners className="border-fg/30" size={14} />
        <div className="flex flex-col gap-10 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="display text-[clamp(3rem,9vw,7.5rem)]">
            Golpea la
            <br />
            primera loseta<span className="text-accent">.</span>
          </h2>
          <ButtonLink href="/inspeccion" className="lg:min-w-64">
            Iniciar inspección
          </ButtonLink>
        </div>
      </section>

      <footer className="flex flex-col gap-2 border-t border-line px-4 py-6 sm:flex-row sm:justify-between sm:px-8">
        <span className="eyebrow">Toc Toc · ConstruThon 2026 · Equipo CT-085 Tres Leches</span>
        <span className="eyebrow !text-dim">Solo datos de prueba · sin cuentas · sin servidor de audio</span>
      </footer>
    </>
  );
}

/** Ilustraciones mínimas de cada paso (SVG, sin archivos externos). */
function StepArt({ kind }: { kind: "calibrar" | "golpear" | "mapa" }) {
  const box = "relative h-36 border border-line bg-surface/60 dot-grid";
  if (kind === "calibrar")
    return (
      <div className={box} aria-hidden>
        <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" fill="none">
          {[0, 1, 2, 3, 4].map((i) => (
            <path
              key={i}
              d={`M10 ${60} ${Array.from({ length: 22 }, (_, k) => `L${10 + k * 10} ${60 + Math.sin(k * 1.3 + i * 0.25) * 34 * Math.exp(-k / 5)}`).join(" ")}`}
              stroke="rgb(237 237 232)"
              strokeOpacity={0.15 + i * 0.12}
              strokeWidth="1"
            />
          ))}
        </svg>
        <span className="eyebrow absolute bottom-2 left-2 !text-[10px]">Ref. firme · 5 golpes</span>
      </div>
    );
  if (kind === "golpear")
    return (
      <div className={box} aria-hidden>
        <svg viewBox="0 0 240 120" className="absolute inset-0 h-full w-full" fill="none">
          <rect x="90" y="30" width="60" height="60" fill="#181816" stroke="rgb(237 237 232 / 0.3)" />
          {[14, 28, 44, 62].map((r, i) => (
            <circle key={r} cx="120" cy="60" r={r} stroke="#3ef0e0" strokeOpacity={0.9 - i * 0.2} strokeWidth="1" />
          ))}
          <circle cx="120" cy="60" r="3" fill="#ededE8" />
        </svg>
        <span className="eyebrow absolute bottom-2 left-2 !text-[10px]">3 golpes · mediana</span>
      </div>
    );
  const cells = ["s", "s", "s", "s", "s", "d", "s", "s", "b", "b", "s", "s", "s", "b", "s", "s"];
  return (
    <div className={`${box} flex items-center justify-center`} aria-hidden>
      <div className="grid w-28 grid-cols-4 gap-[3px] bg-grout p-[3px]">
        {cells.map((c, i) => (
          <span
            key={i}
            className={`relative aspect-square ${c === "b" ? "bg-bad/25" : c === "d" ? "bg-warn/20" : "bg-surface-2"}`}
          >
            {c !== "s" && <span className={`absolute inset-x-0 bottom-0 h-[2px] ${c === "b" ? "bg-bad" : "bg-warn"}`} />}
          </span>
        ))}
      </div>
      <span className="eyebrow absolute bottom-2 left-2 !text-[10px]">Mapa · 3 por revisar</span>
    </div>
  );
}
