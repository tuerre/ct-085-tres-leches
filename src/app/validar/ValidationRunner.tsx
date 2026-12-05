"use client";
/**
 * /validar: pruebas de precisión con losetas reales.
 * La persona indica la condición real (firme o hueca), graba golpes y ve
 * aciertos, errores y la matriz de confusión. Solo cifras medidas.
 */
import { useCallback, useEffect, useState } from "react";
import { useAudioEngine, useHitListener } from "@/hooks/useAudioEngine";
import { MicPermission, NoiseCheck, type NoiseResult } from "@/components/audio/MicSetup";
import { Eyebrow, Readout } from "@/components/ui/kit";
import { CalibrationStep } from "@/components/inspeccion/CalibrationStep";
import { RejectNotice } from "@/components/inspeccion/HitDots";
import { VERDICT_UI, VerdictIcon } from "@/components/inspeccion/verdict";
import { LiveRipples } from "@/components/audio/LiveRipples";
import { Button } from "@/components/ui/Button";
import { buildReference, classifyHit, type Calibration, type Verdict } from "@/lib/audio/classify";
import { extractFeatures } from "@/lib/audio/features";
import type { DetectedHit } from "@/lib/audio/onset";
import { getCurrentInspection } from "@/lib/storage";
import { summarize, toCsv, VALIDATION_GOAL, type Truth, type ValidationSample, type ValidationSummary } from "@/lib/validation";

const KEY = "toctoc:validacion:v1";

interface Saved {
  cal: Calibration | null;
  samples: ValidationSample[];
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw) as Saved;
  } catch {
    /* ignorar */
  }
  return { cal: null, samples: [] };
}
function store(s: Saved) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* sin almacenamiento: sigue en memoria */
  }
}

type Step = "mic" | "ruido" | "calibrar" | "firme" | "hueca" | "probar";

export function ValidationRunner() {
  const { status, engine, start } = useAudioEngine();
  const [noise, setNoise] = useState<NoiseResult | null>(null);
  const [step, setStep] = useState<Step>("mic");
  const [data, setData] = useState<Saved>({ cal: null, samples: [] });
  const [truth, setTruth] = useState<Truth>("firme");
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [pulse, setPulse] = useState(0);
  const [firmTmp, setFirmTmp] = useState<DetectedHit[] | null>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage al montar
    setData(load());
  }, []);

  const update = useCallback((next: Saved) => {
    setData(next);
    store(next);
  }, []);

  const onHit = useCallback(
    (h: DetectedHit) => {
      setPulse((p) => p + 1);
      if (h.status !== "ok") return setRejected(h.status);
      setRejected(null);
      setData((prev) => {
        if (!prev.cal) return prev;
        const f = extractFeatures(h.samples, h.sampleRate);
        const full = classifyHit(prev.cal, f);
        const firmOnly = classifyHit({ firm: prev.cal.firm }, f);
        const sample: ValidationSample = {
          n: prev.samples.length + 1,
          truth,
          verdict: full.verdict,
          verdictFirmOnly: firmOnly.verdict,
          distFirm: full.distFirm.total,
          distHollow: full.distHollow?.total,
          ratio: full.ratio,
          dominantHz: f.dominantHz,
          centroidHz: f.centroidHz,
          decayMs: f.decayMs,
          lowBandRatio: f.lowBandRatio,
          peak: h.peak,
          snrDb: h.snrDb,
          time: new Date().toISOString(),
        };
        const next = { ...prev, samples: [...prev.samples, sample] };
        store(next);
        return next;
      });
    },
    [truth],
  );
  useHitListener(engine, noise?.rms ?? null, step === "probar", onHit);

  const inspCal = typeof window !== "undefined" ? getCurrentInspection() : null;
  const summary = summarize(data.samples);
  const summaryFirmOnly = summarize(data.samples, (s) => s.verdictFirmOnly);

  const downloadCsv = () => {
    const blob = new Blob([toCsv(data.samples)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `toctoc-validacion-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-3">
        <Eyebrow index="VAL">Modo de validación</Eyebrow>
        <h1 className="display text-[2.6rem] sm:text-6xl">
          ¿Qué tan bien
          <br />
          distingue?
        </h1>
        <p className="max-w-xl text-[15px] leading-relaxed text-muted">
          Meta inicial: {VALIDATION_GOAL.perClass} golpes en losetas firmes y {VALIDATION_GOAL.perClass} en huecas
          conocidas, con al menos {VALIDATION_GOAL.accuracy * 100}% de aciertos. Usa losetas distintas a las de
          calibración. Todas las cifras de esta página salen de tus golpes.
        </p>
      </header>

      {step === "mic" && (
        <MicPermission
          status={status}
          onStart={async () => {
            if (await start()) setStep("ruido");
          }}
        />
      )}
      {step === "ruido" && engine && (
        <NoiseCheck
          engine={engine}
          onDone={(n) => {
            setNoise(n);
            setStep(data.cal ? "probar" : "calibrar");
          }}
        />
      )}

      {step === "calibrar" && (
        <section className="flex flex-col gap-4">
          <Eyebrow>Calibración · elige la referencia</Eyebrow>
          <Button onClick={() => setStep("firme")} arrow>
            Calibrar aquí (firme + hueca)
          </Button>
          {inspCal?.firm && (
            <Button
              variant="secondary"
              onClick={() => {
                update({ ...data, cal: { firm: inspCal.firm!.model, hollow: inspCal.hollow?.model } });
                setStep("probar");
              }}
            >
              Usar la de «{inspCal.name}»
            </Button>
          )}
        </section>
      )}
      {step === "firme" && engine && noise && (
        <CalibrationStep
          key="vf"
          kind="firme"
          engine={engine}
          noiseRms={noise.rms}
          onDone={(h) => {
            setFirmTmp(h);
            setStep("hueca");
          }}
        />
      )}
      {step === "hueca" && engine && noise && firmTmp && (
        <CalibrationStep
          key="vh"
          kind="hueca"
          engine={engine}
          noiseRms={noise.rms}
          onDone={(h) => {
            const f = (x: DetectedHit[]) => x.map((d) => extractFeatures(d.samples, d.sampleRate));
            update({ ...data, cal: { firm: buildReference(f(firmTmp)), hollow: buildReference(f(h)) } });
            setStep("probar");
          }}
          onSkip={() => {
            const f = firmTmp.map((d) => extractFeatures(d.samples, d.sampleRate));
            update({ ...data, cal: { firm: buildReference(f) } });
            setStep("probar");
          }}
        />
      )}

      {step === "probar" && engine && (
        <section className="flex flex-col gap-5">
          <Eyebrow>Indica la condición real de la loseta y golpea</Eyebrow>
          <div role="radiogroup" aria-label="Condición real de la loseta" className="grid grid-cols-2 gap-2">
            {(["firme", "hueca"] as const).map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={truth === t}
                onClick={() => setTruth(t)}
                className={`flex min-h-20 flex-col items-start justify-between border p-3 text-left text-2xl font-semibold tracking-[-0.03em] transition-colors ${
                  truth === t ? "border-fg bg-fg text-bg" : "border-line-strong text-muted hover:border-fg/40"
                }`}
              >
                {t === "firme" ? "Firme" : "Hueca"}
                <span className={`tnum font-mono text-[11px] font-normal tracking-normal ${truth === t ? "text-bg/60" : "text-dim"}`}>
                  {summary.perTruth[t]}/{VALIDATION_GOAL.perClass} golpes
                </span>
              </button>
            ))}
          </div>
          <LiveRipples analyser={engine.analyser} pulse={pulse} size={260} />
          <RejectNotice status={rejected} />
          {data.samples.length > 0 && <LastSamples samples={data.samples} />}
        </section>
      )}

      {data.samples.length > 0 && (
        <Results summary={summary} firmOnly={data.cal?.hollow ? summaryFirmOnly : null} />
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="secondary" size="md" disabled={data.samples.length === 0} onClick={downloadCsv}>
          Exportar CSV
        </Button>
        <Button
          variant="ghost"
          size="md"
          disabled={data.samples.length === 0}
          onClick={() => update({ ...data, samples: data.samples.slice(0, -1) })}
        >
          Borrar último golpe
        </Button>
        <Button
          variant="danger"
          size="md"
          disabled={!data.cal && data.samples.length === 0}
          onClick={() => {
            if (!confirm("¿Borrar todos los golpes y la calibración de validación?")) return;
            update({ cal: null, samples: [] });
            setStep(engine ? (noise ? "calibrar" : "ruido") : "mic");
          }}
        >
          Reiniciar validación
        </Button>
      </div>
    </div>
  );
}

function LastSamples({ samples }: { samples: ValidationSample[] }) {
  return (
    <ul className="flex flex-col border-t border-line" aria-live="polite">
      {samples
        .slice(-4)
        .reverse()
        .map((s) => {
          const ok = (s.truth === "firme" && s.verdict === "similar") || (s.truth === "hueca" && s.verdict === "distinto");
          const ui = VERDICT_UI[s.verdict];
          return (
            <li key={s.n} className="flex items-center justify-between border-b border-line py-2.5 text-sm">
              <span className="tnum font-mono text-xs text-muted">
                #{String(s.n).padStart(2, "0")} · real: {s.truth}
              </span>
              <span className={`flex items-center gap-2 ${ui.text}`}>
                <VerdictIcon verdict={s.verdict} className="h-3.5 w-3.5" />
                {ui.label}
                <span className="font-mono text-[11px] uppercase text-muted">
                  · {s.verdict === "dudoso" ? "sin decisión" : ok ? "acierto" : "error"}
                </span>
              </span>
            </li>
          );
        })}
    </ul>
  );
}

const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toFixed(0)}%`);
const VERDICTS: Verdict[] = ["similar", "dudoso", "distinto"];

function Results({ summary, firmOnly }: { summary: ValidationSummary; firmOnly: ValidationSummary | null }) {
  const m = summary.matrix;
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Eyebrow>{`Resultados · ${summary.total} golpes medidos`}</Eyebrow>
        <h2 className="display text-4xl">{summary.goalReached ? "Meta alcanzada." : "Resultados medidos."}</h2>
      </div>
      <div className="grid grid-cols-2 border-y border-line sm:grid-cols-4 [&>*:nth-child(n+2)]:sm:border-l [&>*:nth-child(even)]:border-l [&>*]:border-line">
        <Stat label="Aciertos (todos)" value={pct(summary.accuracyAll)} hint="dudoso cuenta como no acierto" />
        <Stat label="Aciertos con decisión" value={pct(summary.accuracyDecided)} hint="sin contar dudosos" />
        <Stat label="Dudosos" value={pct(summary.dudosoRate)} />
        <Stat label="Huecas no detectadas" value={String(summary.missedHollow)} hint="el error más grave" />
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="mb-2 text-left text-muted">Matriz de confusión (filas: condición real; columnas: resultado de Toc Toc)</caption>
          <thead>
            <tr>
              <th className="border-b border-line p-2.5 text-left font-normal text-muted">Real \ Resultado</th>
              {VERDICTS.map((v) => (
                <th key={v} className="border-b border-line p-2.5 font-medium">
                  <span className={`inline-flex items-center gap-1.5 ${VERDICT_UI[v].text}`}>
                    <VerdictIcon verdict={v} className="h-3.5 w-3.5" />
                    <span className="font-mono text-[11px] uppercase tracking-[0.08em]">{VERDICT_UI[v].short}</span>
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(["firme", "hueca"] as const).map((t) => (
              <tr key={t}>
                <th className="border-b border-line p-2.5 text-left font-medium capitalize">{t}</th>
                {VERDICTS.map((v) => {
                  const hit = (t === "firme" && v === "similar") || (t === "hueca" && v === "distinto");
                  return (
                    <td
                      key={v}
                      className={`border-b border-line p-2.5 text-center font-mono ${hit ? "bg-accent/10 text-fg" : v === "dudoso" ? "text-muted" : m[t][v] ? "text-bad" : "text-muted"}`}
                    >
                      {m[t][v]}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {firmOnly && (
        <p className="text-sm text-muted">
          Comparación: usando solo la referencia firme, los aciertos serían {pct(firmOnly.accuracyAll)} (
          {firmOnly.missedHollow} huecas no detectadas).
        </p>
      )}
      {summary.total < VALIDATION_GOAL.perClass * 2 && (
        <p className="text-sm text-muted">
          Con pocos golpes los porcentajes cambian mucho. Completa al menos {VALIDATION_GOAL.perClass} de cada tipo
          antes de sacar conclusiones.
        </p>
      )}
    </section>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="px-3 py-4 first:pl-0">
      <Readout label={label} value={value} className="[&>span:last-child]:text-3xl" />
      {hint && <p className="mt-1.5 text-[11px] text-dim">{hint}</p>}
    </div>
  );
}
