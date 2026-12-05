"use client";
/**
 * Asistente de inspección:
 * crear → micrófono → ruido → calibrar firme → calibrar hueca (opcional) → escanear.
 * La inspección se guarda en localStorage después de cada paso.
 *
 * Modo archivo: sin micrófono se puede seguir subiendo grabaciones (se salta
 * la medición de ruido; cada archivo estima su propio ruido de fondo).
 * Parámetros: ?id=… abre esa inspección; ?loseta=B3 la deja seleccionada al escanear;
 * &puntos=centro|esquinas abre el golpeo dirigido de esa loseta.
 */
import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useAudioEngine } from "@/hooks/useAudioEngine";
import { MicPermission, NoiseCheck, type NoiseResult } from "@/components/audio/MicSetup";
import { CalibrationStep } from "@/components/inspeccion/CalibrationStep";
import { ScanStep } from "@/components/inspeccion/ScanStep";
import { RetakeStep } from "@/components/inspeccion/RetakeStep";
import { AssistedReference } from "@/components/inspeccion/AssistedReference";
import { Button } from "@/components/ui/Button";
import { StepShell } from "@/components/ui/StepShell";
import { Readout } from "@/components/ui/kit";
import { LimitsNote } from "@/components/ui/LimitsNote";
import { buildReferenceSet } from "@/lib/audio/measure";
import {
  deleteInspection,
  getCurrentInspection,
  getInspection,
  listInspections,
  newId,
  saveInspection,
  setCurrentId,
} from "@/lib/storage";
import { makeTiles, type Inspection } from "@/lib/types";
import type { DetectedHit } from "@/lib/audio/onset";

type Step = "cargando" | "inicio" | "crear" | "mic" | "ruido" | "firme" | "hueca" | "escanear";

const STEPS: Array<{ id: Step; label: string }> = [
  { id: "crear", label: "Área" },
  { id: "mic", label: "Micrófono" },
  { id: "ruido", label: "Ruido" },
  { id: "firme", label: "Calibrar" },
  { id: "escanear", label: "Escanear" },
];

export function InspectionWizard() {
  const { status, engine, start } = useAudioEngine();
  const [step, setStep] = useState<Step>("cargando");
  const [insp, setInsp] = useState<Inspection | null>(null);
  const [noise, setNoise] = useState<NoiseResult | null>(null);
  const [fileMode, setFileMode] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const [recalibrating, setRecalibrating] = useState(false);
  const [assisted, setAssisted] = useState(false);
  const [initialTile, setInitialTile] = useState<string | null>(null);
  const [retake, setRetake] = useState<"centro" | "esquinas" | null>(null);
  const [others, setOthers] = useState<Inspection[]>([]);
  const reduceMotion = useReducedMotion();

  // Cargar la inspección en curso (solo en el navegador).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const byId = params.get("id");
    const fromParam = byId ? getInspection(byId) : null;
    const current = fromParam ?? getCurrentInspection();
    const usable = current && !current.isDemo ? current : null;
    if (usable) setCurrentId(usable.id);
    const tile = params.get("loseta");
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única de localStorage y de la URL al montar */
    setInsp(usable);
    setInitialTile(usable && tile && usable.tiles.some((t) => t.id === tile) ? tile : null);
    const points = params.get("puntos");
    if (usable?.firm && (points === "centro" || points === "esquinas") && usable.tiles.some((t) => t.id === tile && !t.excluded))
      setRetake(points);
    setOthers(listInspections().filter((i) => !i.isDemo));
    setStep(usable ? "inicio" : "crear");
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const persist = useCallback((next: Inspection) => {
    setInsp(next);
    setSaveError(!saveInspection(next));
    setCurrentId(next.id);
  }, []);

  const afterNoise = (n: NoiseResult) => {
    setNoise(n);
    if (insp) persist({ ...insp, noiseDb: n.db, sampleRate: engine?.sampleRate });
    setStep(insp?.firm && !recalibrating ? "escanear" : "firme");
  };

  const goMic = () => {
    if (fileMode) return setStep(insp?.firm ? "escanear" : "firme");
    setStep(engine ? (noise ? (insp?.firm ? "escanear" : "firme") : "ruido") : "mic");
  };

  const startFileMode = () => {
    setFileMode(true);
    setStep(insp?.firm && !recalibrating ? "escanear" : "firme");
  };

  const openInspection = (i: Inspection) => {
    setCurrentId(i.id);
    setInsp(i);
    setInitialTile(null);
    setRetake(null);
    setStep("inicio");
  };

  const removeInspection = (i: Inspection) => {
    if (!window.confirm(`¿Borrar «${i.name}» de este dispositivo? No se puede deshacer.`)) return;
    deleteInspection(i.id);
    setOthers((list) => list.filter((x) => x.id !== i.id));
    if (insp?.id === i.id) {
      setInsp(null);
      setStep("crear");
    }
  };

  const onFirm = (hits: DetectedHit[]) => {
    if (!insp) return;
    persist({ ...insp, firm: buildReferenceSet(hits), hollow: recalibrating ? undefined : insp.hollow });
    setAssisted(false);
    setStep("hueca");
  };
  const onHollow = (hits: DetectedHit[] | null) => {
    if (!insp) return;
    persist({ ...insp, hollow: hits ? buildReferenceSet(hits) : undefined });
    setRecalibrating(false);
    setStep("escanear");
  };

  const stepIndex = STEPS.findIndex((s) => s.id === (step === "hueca" ? "firme" : step));
  const idx = stepIndex >= 0 ? String(stepIndex + 1).padStart(2, "0") : undefined;
  const canListen = !!engine || fileMode;
  const noiseRms = noise?.rms ?? null;
  const listed = others.filter((i) => i.id !== insp?.id || step === "crear");

  return (
    <div className="flex flex-col gap-10">
      {stepIndex >= 0 && <StepRail current={stepIndex} fileMode={fileMode} />}

      {saveError && (
        <p role="alert" className="border-l-2 border-warn bg-warn/[0.06] px-4 py-3 text-sm">
          No se pudo guardar en este dispositivo (almacenamiento lleno o bloqueado). La inspección sigue en memoria: no
          cierres la página hasta exportar el reporte.
        </p>
      )}

      {fileMode && step !== "inicio" && step !== "crear" && (
        <p className="border-l-2 border-line-strong pl-3 text-sm text-muted">
          Modo archivo: sin micrófono. Sube grabaciones (WAV, MP3, M4A…) hechas con el celular cerca de la loseta.
        </p>
      )}

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
          transition={{ duration: reduceMotion ? 0.12 : 0.28, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col gap-10"
        >
          {step === "cargando" && <p className="eyebrow">Cargando…</p>}

          {step === "inicio" && insp && (
            <StepShell
              label="Inspección en curso"
              title={insp.name}
              description={
                initialTile
                  ? `Vas a golpear ${retake === "esquinas" ? "las esquinas de" : "de nuevo"} la loseta ${initialTile}. Activa el micrófono y mide el ruido otra vez; la calibración se conserva.`
                  : "Para continuar hay que activar el micrófono y medir el ruido otra vez. La calibración se conserva."
              }
              actions={
                <>
                  <Button onClick={goMic} arrow>
                    {initialTile ? (retake === "esquinas" ? `Golpear esquinas de ${initialTile}` : `Medir de nuevo ${initialTile}`) : "Continuar inspección"}
                  </Button>
                  <Button variant="secondary" onClick={() => setStep("crear")}>
                    Nueva inspección
                  </Button>
                </>
              }
            >
              <div className="grid grid-cols-3 border-y border-line">
                <Readout
                  label="Medidas"
                  value={`${insp.tiles.filter((t) => t.result && !t.excluded).length}/${insp.tiles.filter((t) => !t.excluded).length}`}
                  className="py-3"
                />
                <Readout
                  label="Para revisar"
                  value={insp.tiles.filter((t) => t.result?.verdict === "distinto" && !t.excluded).length}
                  className="border-l border-line py-3 pl-4"
                />
                <Readout label="Cuadrícula" value={`${insp.rows}×${insp.cols}`} className="border-l border-line py-3 pl-4" />
              </div>
            </StepShell>
          )}

          {step === "crear" && (
            <CreateForm
              index={idx}
              onCreate={(name, rows, cols) => {
                const now = new Date().toISOString();
                const created: Inspection = {
                  id: newId(),
                  name,
                  rows,
                  cols,
                  createdAt: now,
                  updatedAt: now,
                  isDemo: false,
                  tiles: makeTiles(rows, cols),
                };
                persist(created);
                setOthers((list) => [created, ...list]);
                setInitialTile(null);
                setRetake(null);
                setNoise(null);
                setStep(fileMode ? "firme" : engine ? "ruido" : "mic");
              }}
            />
          )}

          {step === "mic" && (
            <MicPermission
              index={idx}
              status={status}
              onStart={async () => {
                if (await start()) {
                  setFileMode(false);
                  setStep("ruido");
                }
              }}
              onFileMode={startFileMode}
            />
          )}

          {step === "ruido" && engine && <NoiseCheck index={idx} engine={engine} onDone={afterNoise} />}

          {step === "firme" && canListen && !assisted && (
            <CalibrationStep index={idx} key="firme" kind="firme" engine={engine} noiseRms={noiseRms} onDone={onFirm} onAssist={() => setAssisted(true)} />
          )}
          {step === "firme" && canListen && assisted && (
            <AssistedReference engine={engine} noiseRms={noiseRms} onDone={onFirm} onBack={() => setAssisted(false)} />
          )}
          {step === "hueca" && canListen && (
            <CalibrationStep
              index={idx}
              key="hueca"
              kind="hueca"
              engine={engine}
              noiseRms={noiseRms}
              onDone={(h) => onHollow(h)}
              onSkip={() => onHollow(null)}
            />
          )}

          {step === "escanear" && canListen && insp && retake && initialTile && (
            <RetakeStep
              inspection={insp}
              tileId={initialTile}
              points={retake}
              engine={engine}
              noiseRms={noiseRms}
              onChange={persist}
              onScan={() => {
                setRetake(null);
                setInitialTile(null);
              }}
            />
          )}

          {step === "escanear" && canListen && insp && !(retake && initialTile) && (
            <ScanStep
              index={idx}
              inspection={insp}
              engine={engine}
              noiseRms={noiseRms}
              initialTile={initialTile}
              onChange={persist}
              onRecalibrate={() => {
                setRecalibrating(true);
                setStep("firme");
              }}
            />
          )}

          {(step === "crear" || step === "inicio") && listed.length > 0 && (
            <InspectionList items={listed} onOpen={openInspection} onDelete={removeInspection} />
          )}
          {(step === "crear" || step === "inicio") && <LimitsNote />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/**
 * Riel de pasos. En móvil solo números + la etiqueta del paso actual
 * (cinco etiquetas no caben sin truncar); en pantallas anchas, todas.
 */
function StepRail({ current, fileMode }: { current: number; fileMode: boolean }) {
  return (
    <ol className="grid grid-cols-5 border-b border-line" aria-label="Progreso de la inspección">
      {STEPS.map((s, i) => {
        const skipped = fileMode && (s.id === "mic" || s.id === "ruido");
        const label = skipped ? "Archivo" : s.label;
        return (
          <li
            key={s.id}
            aria-current={i === current ? "step" : undefined}
            className={`relative pb-3 ${i === current ? "text-fg" : i < current ? "text-muted" : "text-dim"}`}
          >
            <span className="tnum block font-mono text-[10px]">{String(i + 1).padStart(2, "0")}</span>
            <span
              className={`block truncate font-mono text-[10px] uppercase tracking-[0.1em] sm:text-[11px] ${
                i === current ? "" : "sr-only sm:not-sr-only"
              }`}
            >
              {label}
            </span>
            <span
              aria-hidden
              className={`absolute -bottom-px left-0 h-px ${i < current ? "w-full bg-fg/50" : i === current ? "w-full bg-accent" : "w-0"}`}
            />
          </li>
        );
      })}
    </ol>
  );
}

/** Inspecciones guardadas en este dispositivo: abrir o borrar. */
function InspectionList({
  items,
  onOpen,
  onDelete,
}: {
  items: Inspection[];
  onOpen: (i: Inspection) => void;
  onDelete: (i: Inspection) => void;
}) {
  return (
    <section aria-labelledby="guardadas" className="flex flex-col gap-3">
      <h2 id="guardadas" className="eyebrow">
        Guardadas en este dispositivo
      </h2>
      <ul className="flex flex-col border-t border-line">
        {items.map((i) => {
          const active = i.tiles.filter((t) => !t.excluded);
          const measured = active.filter((t) => t.result).length;
          const flagged = active.filter((t) => t.result?.verdict === "distinto").length;
          return (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-line py-3">
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[15px]">{i.name}</span>
                <span className="tnum font-mono text-[11px] text-muted">
                  {new Date(i.updatedAt).toLocaleDateString("es-PE", { day: "2-digit", month: "short" })} · {i.rows}×{i.cols} ·{" "}
                  {measured}/{active.length} medidas{flagged ? ` · ${flagged} para revisar` : ""}
                </span>
              </div>
              <div className="flex gap-4">
                <button type="button" onClick={() => onOpen(i)} className="eyebrow py-2 hover:!text-fg">
                  Abrir →
                </button>
                <button type="button" onClick={() => onDelete(i)} className="eyebrow py-2 hover:!text-bad">
                  Borrar
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function CreateForm({ onCreate, index }: { onCreate: (name: string, rows: number, cols: number) => void; index?: string }) {
  const [name, setName] = useState("Baño principal");
  const [rows, setRows] = useState(4);
  const [cols, setCols] = useState(4);
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(name.trim() || "Área sin nombre", rows, cols);
      }}
    >
      <StepShell
        index={index}
        label="Área a inspeccionar"
        title={
          <>
            ¿Qué piso
            <br />
            vamos a escuchar?
          </>
        }
        description="Ponle un nombre al área y dibuja su cuadrícula. Las filas van con letra (A, B, C…) y las columnas con número."
        actions={
          <Button type="submit" arrow>
            Crear inspección
          </Button>
        }
      >
        <label className="flex flex-col gap-2">
          <span className="eyebrow">Nombre del área</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            className="min-h-14 border-b border-line-strong bg-transparent text-2xl tracking-[-0.02em] outline-none transition-colors focus:border-accent"
          />
        </label>
        <div className="grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="grid grid-cols-2 gap-3">
            <Stepper label="Filas" value={rows} onChange={setRows} />
            <Stepper label="Columnas" value={cols} onChange={setCols} />
          </div>
          <GridPreview rows={rows} cols={cols} />
        </div>
      </StepShell>
    </form>
  );
}

/** Vista previa en vivo de la cuadrícula elegida. */
function GridPreview({ rows, cols }: { rows: number; cols: number }) {
  return (
    <div className="flex items-end gap-4">
      <div
        aria-hidden
        className="grid w-28 gap-[2px] bg-grout p-[2px]"
        style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}
      >
        {Array.from({ length: rows * cols }, (_, i) => (
          <span key={i} className="aspect-square bg-surface-2" />
        ))}
      </div>
      <Readout label="Losetas" value={rows * cols} />
    </div>
  );
}

function Stepper({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  const set = (v: number) => onChange(Math.max(1, Math.min(12, v)));
  return (
    <div className="flex flex-col gap-2">
      <span className="eyebrow">{label}</span>
      <div className="flex min-h-14 items-center justify-between border border-line-strong">
        <button
          type="button"
          aria-label={`Menos ${label.toLowerCase()}`}
          onClick={() => set(value - 1)}
          className="h-14 w-12 text-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          −
        </button>
        <span className="tnum font-mono text-2xl" aria-live="polite">
          {String(value).padStart(2, "0")}
        </span>
        <button
          type="button"
          aria-label={`Más ${label.toLowerCase()}`}
          onClick={() => set(value + 1)}
          className="h-14 w-12 text-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg"
        >
          +
        </button>
      </div>
    </div>
  );
}
