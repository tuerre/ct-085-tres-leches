"use client";
/**
 * /validar: pruebas de precisión con losetas reales.
 * La persona indica la condición real (firme o hueca), graba golpes y ve
 * aciertos, errores y la matriz de confusión. Solo cifras medidas.
 *
 * Por defecto se valida POR LOSETA (3 golpes → mediana), igual que en la
 * inspección; el modo por golpe queda como opción más exigente.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useAudioEngine, useHitListener } from "@/hooks/useAudioEngine";
import { useWakeLock } from "@/hooks/useWakeLock";
import { MicPermission, NoiseCheck, type NoiseResult } from "@/components/audio/MicSetup";
import { Eyebrow, Readout } from "@/components/ui/kit";
import { CalibrationStep } from "@/components/inspeccion/CalibrationStep";
import { HitDots, RejectNotice } from "@/components/inspeccion/HitDots";
import { VERDICT_UI, VerdictIcon } from "@/components/inspeccion/verdict";
import { LiveRipples } from "@/components/audio/LiveRipples";
import { LevelMeter } from "@/components/audio/LevelMeter";
import { AudioUpload } from "@/components/audio/AudioUpload";
import { Button } from "@/components/ui/Button";
import { AUDIO_CONFIG } from "@/lib/audio/config";
import { buildReference, classifyHit, classifyTile, type Calibration, type Verdict } from "@/lib/audio/classify";
import { extractFeatures } from "@/lib/audio/features";
import type { DetectedHit } from "@/lib/audio/onset";
import { buzz } from "@/lib/haptics";
import { getCurrentInspection } from "@/lib/storage";
import type { Inspection } from "@/lib/types";
import {
  byUnit,
  hitsOf,
  resultSentence,
  summarize,
  toCsv,
  unitOf,
  VALIDATION_GOAL,
  type Truth,
  type ValidationSample,
  type ValidationSummary,
  type ValidationUnit,
} from "@/lib/validation";

const KEY = "toctoc:validacion:v1";

interface Saved {
  cal: Calibration | null;
  samples: ValidationSample[];
}

function load(): Saved {
  try {
    const raw = localStorage.getItem(KEY);
    const data = raw ? (JSON.parse(raw) as Saved) : null;
    if (data && Array.isArray(data.samples)) return data;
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

/** Convierte uno (por golpe) o varios golpes (por loseta) en una muestra de validación. */
function makeSample(cal: Calibration, hits: DetectedHit[], unit: ValidationUnit, truth: Truth, n: number): ValidationSample {
  const feats = hits.map((h) => extractFeatures(h.samples, h.sampleRate));
  const full = classifyTile(cal, feats);
  const firmOnly = classifyTile({ firm: cal.firm }, feats);
  const i = full.medianIndex;
  const c = full.perHit[i] ?? classifyHit(cal, feats[i]);
  return {
    n,
    unit,
    truth,
    verdict: full.verdict,
    verdictFirmOnly: firmOnly.verdict,
    distFirm: c.distFirm.total,
    distHollow: c.distHollow?.total,
    ratio: c.ratio,
    dominantHz: feats[i].dominantHz,
    centroidHz: feats[i].centroidHz,
    decayMs: feats[i].decayMs,
    lowBandRatio: feats[i].lowBandRatio,
    peak: hits[i].peak,
    snrDb: hits[i].snrDb,
    time: new Date().toISOString(),
  };
}

type Step = "mic" | "ruido" | "calibrar" | "firme" | "hueca" | "probar";

export function ValidationRunner() {
  const { status, engine, start } = useAudioEngine();
  const [noise, setNoise] = useState<NoiseResult | null>(null);
  const [fileMode, setFileMode] = useState(false);
  const [step, setStep] = useState<Step>("mic");
  const [data, setData] = useState<Saved>({ cal: null, samples: [] });
  const [inspCal, setInspCal] = useState<Inspection | null>(null);
  const [truth, setTruth] = useState<Truth>("firme");
  const [unit, setUnit] = useState<ValidationUnit>("loseta");
  const [pending, setPending] = useState<DetectedHit[]>([]);
  const [rejected, setRejected] = useState<DetectedHit["status"] | null>(null);
  const [pulse, setPulse] = useState(0);
  const [firmTmp, setFirmTmp] = useState<DetectedHit[] | null>(null);
  const perTile = AUDIO_CONFIG.hitsPerTile;
  const need = unit === "loseta" ? perTile : 1;
  useWakeLock(step === "probar");

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única de localStorage al montar */
    setData(load());
    setInspCal(getCurrentInspection());
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const update = useCallback((next: Saved) => {
    setData(next);
    store(next);
  }, []);

  // Estado más reciente para el callback del micrófono.
  const live = useRef({ truth, unit, pending, need });
  useEffect(() => {
    live.current = { truth, unit, pending, need };
  }, [truth, unit, pending, need]);

  /** Agrega golpes válidos; al juntar los necesarios, registra la muestra. */
  const addOk = useCallback((ok: DetectedHit[]) => {
    const { truth: t, unit: u, pending: p, need: k } = live.current;
    let queue = [...p, ...ok];
    const groups: DetectedHit[][] = [];
    while (queue.length >= k) {
      groups.push(queue.slice(0, k));
      queue = queue.slice(k);
    }
    setPending(queue);
    if (!groups.length) return buzz();
    buzz([40, 60, 40]);
    setData((prev) => {
      if (!prev.cal) return prev;
      const added = groups.map((g, j) => makeSample(prev.cal!, g, u, t, prev.samples.length + j + 1));
      const next = { ...prev, samples: [...prev.samples, ...added] };
      store(next);
      return next;
    });
  }, []);

  const onHit = useCallback(
    (h: DetectedHit) => {
      setPulse((p) => p + 1);
      if (h.status !== "ok") return setRejected(h.status);
      setRejected(null);
      addOk([h]);
    },
    [addOk],
  );
  useHitListener(engine, noise?.rms ?? null, step === "probar" && !fileMode, onHit);

  const onUpload = (list: DetectedHit[]) => {
    const ok = list.filter((h) => h.status === "ok");
    setRejected(ok.length ? null : (list.find((h) => h.status !== "ok")?.status ?? "debil"));
    if (ok.length) addOk(ok);
  };

  const changeTruth = (t: Truth) => {
    setTruth(t);
    setPending([]); // golpes a medias no se mezclan entre condiciones
  };
  const changeUnit = (u: ValidationUnit) => {
    setUnit(u);
    setPending([]);
  };

  const editSample = (n: number, patch: Partial<ValidationSample> | null) =>
    update({
      ...data,
      samples: patch === null ? data.samples.filter((s) => s.n !== n) : data.samples.map((s) => (s.n === n ? { ...s, ...patch } : s)),
    });

  const shown = byUnit(data.samples, unit);
  const summary = summarize(shown);
  const summaryFirmOnly = summarize(shown, (s) => s.verdictFirmOnly);
  const unitWord = unit === "loseta" ? "losetas" : "golpes";

  const downloadCsv = () => {
    const blob = new Blob([toCsv(data.samples)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `toctoc-validacion-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const listening = !!engine || fileMode;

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
          Meta inicial: {VALIDATION_GOAL.perClass} losetas firmes y {VALIDATION_GOAL.perClass} huecas conocidas, con al
          menos {VALIDATION_GOAL.accuracy * 100}% de aciertos. Usa losetas distintas a las de calibración. Todas las
          cifras de esta página salen de tus golpes.
        </p>
      </header>

      {step === "mic" && (
        <MicPermission
          status={status}
          onStart={async () => {
            if (await start()) {
              setFileMode(false);
              setStep("ruido");
            }
          }}
          onFileMode={() => {
            setFileMode(true);
            setStep(data.cal ? "probar" : "calibrar");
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
      {step === "firme" && listening && (
        <CalibrationStep
          key="vf"
          kind="firme"
          engine={engine}
          noiseRms={noise?.rms ?? null}
          onDone={(h) => {
            setFirmTmp(h);
            setStep("hueca");
          }}
        />
      )}
      {step === "hueca" && listening && firmTmp && (
        <CalibrationStep
          key="vh"
          kind="hueca"
          engine={engine}
          noiseRms={noise?.rms ?? null}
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

      {step === "probar" && listening && (
        <section className="flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Eyebrow>Indica la condición real de la loseta y golpea</Eyebrow>
            <div role="radiogroup" aria-label="Unidad de validación" className="flex border border-line-strong">
              {(["loseta", "golpe"] as const).map((u) => (
                <button
                  key={u}
                  role="radio"
                  aria-checked={unit === u}
                  onClick={() => changeUnit(u)}
                  className={`eyebrow px-3 py-2 ${unit === u ? "bg-fg !text-bg" : "hover:!text-fg"}`}
                >
                  {u === "loseta" ? `Por loseta · ${perTile} golpes` : "Por golpe"}
                </button>
              ))}
            </div>
          </div>
          <div role="radiogroup" aria-label="Condición real de la loseta" className="grid grid-cols-2 gap-2">
            {(["firme", "hueca"] as const).map((t) => (
              <button
                key={t}
                role="radio"
                aria-checked={truth === t}
                onClick={() => changeTruth(t)}
                className={`flex min-h-20 flex-col items-start justify-between border p-3 text-left text-2xl font-semibold tracking-[-0.03em] transition-colors ${
                  truth === t ? "border-fg bg-fg text-bg" : "border-line-strong text-muted hover:border-fg/40"
                }`}
              >
                {t === "firme" ? "Firme" : "Hueca"}
                <span className={`tnum font-mono text-[11px] font-normal tracking-normal ${truth === t ? "text-bg/60" : "text-dim"}`}>
                  {summary.perTruth[t]}/{VALIDATION_GOAL.perClass} {unitWord}
                </span>
              </button>
            ))}
          </div>

          {/* Indicador grande: evita registrar 20 golpes con la condición equivocada. */}
          <p
            role="status"
            className={`flex items-center justify-between gap-3 border-l-4 px-4 py-3 ${
              truth === "firme" ? "border-ok bg-ok/[0.06]" : "border-bad bg-bad/[0.07]"
            }`}
          >
            <span className="text-lg font-semibold tracking-[-0.02em]">
              Registrando como <span className="uppercase">{truth}</span>
            </span>
            <span className="eyebrow">{unit === "loseta" ? `${perTile} golpes = 1 loseta` : "cada golpe cuenta"}</span>
          </p>

          {unit === "loseta" && <HitDots count={pending.length} target={perTile} label="Golpes de esta loseta" />}
          {engine && !fileMode && (
            <>
              <LevelMeter analyser={engine.analyser} className="md:hidden" />
              <div className="hidden md:block">
                <LiveRipples analyser={engine.analyser} pulse={pulse} size={260} />
              </div>
            </>
          )}
          <RejectNotice status={rejected} />
          <AudioUpload
            onHits={onUpload}
            label={fileMode ? `Subir audio (${need === 1 ? "golpes" : `${perTile} golpes por loseta`})` : "O subir un audio"}
          />
          {shown.length > 0 && <SampleList samples={shown} onEdit={editSample} />}
        </section>
      )}

      {shown.length > 0 && <Results summary={summary} unitWord={unitWord} firmOnly={data.cal?.hollow ? summaryFirmOnly : null} />}

      <div className="flex flex-col gap-3 sm:flex-row">
        <Button variant="secondary" size="md" disabled={data.samples.length === 0} onClick={downloadCsv}>
          Exportar CSV
        </Button>
        <Button
          variant="danger"
          size="md"
          disabled={!data.cal && data.samples.length === 0}
          onClick={() => {
            if (!confirm("¿Borrar todas las muestras y la calibración de validación?")) return;
            update({ cal: null, samples: [] });
            setPending([]);
            setStep(fileMode ? "calibrar" : engine ? (noise ? "calibrar" : "ruido") : "mic");
          }}
        >
          Reiniciar validación
        </Button>
      </div>
    </div>
  );
}

/** Muestras registradas, la más reciente arriba. Se puede corregir la condición real o borrar. */
function SampleList({
  samples,
  onEdit,
}: {
  samples: ValidationSample[];
  onEdit: (n: number, patch: Partial<ValidationSample> | null) => void;
}) {
  const [all, setAll] = useState(false);
  const list = [...samples].reverse().slice(0, all ? undefined : 5);
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col border-t border-line" aria-live="polite">
        {list.map((s) => {
          const ok = (s.truth === "firme" && s.verdict === "similar") || (s.truth === "hueca" && s.verdict === "distinto");
          const ui = VERDICT_UI[s.verdict];
          const other: Truth = s.truth === "firme" ? "hueca" : "firme";
          return (
            <li key={s.n} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-line py-2.5 text-sm">
              <span className="tnum font-mono text-xs text-muted">
                #{String(s.n).padStart(2, "0")} · {unitOf(s)} · real: <span className="text-fg">{s.truth}</span>
              </span>
              <span className={`flex items-center gap-2 ${ui.text}`}>
                <VerdictIcon verdict={s.verdict} className="h-3.5 w-3.5" />
                {ui.short}
                <span className="font-mono text-[11px] uppercase text-muted">
                  · {s.verdict === "dudoso" ? "sin decisión" : ok ? "acierto" : "error"}
                </span>
              </span>
              <span className="flex w-full justify-end gap-4 sm:w-auto">
                <button type="button" onClick={() => onEdit(s.n, { truth: other })} className="eyebrow py-1 hover:!text-fg">
                  Era {other}
                </button>
                <button type="button" onClick={() => onEdit(s.n, null)} className="eyebrow py-1 hover:!text-bad" aria-label={`Borrar muestra ${s.n}`}>
                  Borrar
                </button>
              </span>
            </li>
          );
        })}
      </ul>
      {samples.length > 5 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="eyebrow self-start py-1 hover:!text-fg">
          {all ? "Ver menos" : `Ver las ${samples.length} muestras`}
        </button>
      )}
    </div>
  );
}

const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toFixed(0)}%`);
const VERDICTS: Verdict[] = ["similar", "dudoso", "distinto"];

function Results({
  summary,
  unitWord,
  firmOnly,
}: {
  summary: ValidationSummary;
  unitWord: string;
  firmOnly: ValidationSummary | null;
}) {
  const m = summary.matrix;
  const [copied, setCopied] = useState<string | null>(null);
  const sentence = resultSentence(summary, unitWord.startsWith("golpe") ? "golpe" : "loseta");
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Eyebrow>{`Resultados · ${summary.total} ${unitWord}`}</Eyebrow>
        <h2 className="display text-4xl">
          Acertó {hitsOf(summary)} de {summary.total}.
        </h2>
        {summary.goalReached && <p className="text-sm text-ok">Meta alcanzada.</p>}
        <p className="max-w-2xl text-[15px]">{sentence}</p>
        <Button
          variant="secondary"
          size="md"
          className="self-start"
          onClick={() =>
            navigator.clipboard?.writeText(sentence).then(
              () => setCopied(sentence),
              () => setCopied(null),
            )
          }
        >
          {copied === sentence ? "✓ Copiado" : "Copiar resultado"}
        </Button>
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
          Con pocas muestras los porcentajes cambian mucho. Completa al menos {VALIDATION_GOAL.perClass} de cada tipo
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
