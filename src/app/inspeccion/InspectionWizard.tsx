"use client";
/**
 * Asistente de inspección:
 * crear → micrófono → ruido → calibrar firme → calibrar hueca (opcional) → escanear.
 * La inspección se guarda en localStorage después de cada paso.
 */
import { useCallback, useEffect, useState } from "react";
import { useAudioEngine } from "@/hooks/useAudioEngine";
import { MicPermission, NoiseCheck, type NoiseResult } from "@/components/audio/MicSetup";
import { CalibrationStep } from "@/components/inspeccion/CalibrationStep";
import { ScanStep } from "@/components/inspeccion/ScanStep";
import { Button } from "@/components/ui/Button";
import { StepShell } from "@/components/ui/StepShell";
import { Readout } from "@/components/ui/kit";
import { LimitsNote } from "@/components/ui/LimitsNote";
import { buildReferenceSet } from "@/lib/audio/measure";
import { getCurrentInspection, newId, saveInspection, setCurrentId } from "@/lib/storage";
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
  const [saveError, setSaveError] = useState(false);
  const [recalibrating, setRecalibrating] = useState(false);

  // Cargar la inspección en curso (solo en el navegador).
  useEffect(() => {
    const current = getCurrentInspection();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage al montar
    setInsp(current && !current.isDemo ? current : null);
    setStep(current && !current.isDemo ? "inicio" : "crear");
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

  const goMic = () => setStep(engine ? (noise ? (insp?.firm ? "escanear" : "firme") : "ruido") : "mic");

  const onFirm = (hits: DetectedHit[]) => {
    if (!insp) return;
    persist({ ...insp, firm: buildReferenceSet(hits), hollow: recalibrating ? undefined : insp.hollow });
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

  return (
    <div className="flex flex-col gap-10">
      {stepIndex >= 0 && (
        <ol className="grid grid-cols-5 border-b border-line" aria-label="Progreso de la inspección">
          {STEPS.map((s, i) => (
            <li
              key={s.id}
              aria-current={i === stepIndex ? "step" : undefined}
              className={`relative pb-3 ${i === stepIndex ? "text-fg" : i < stepIndex ? "text-muted" : "text-dim"}`}
            >
              <span className="tnum block font-mono text-[10px]">{String(i + 1).padStart(2, "0")}</span>
              <span className="block truncate font-mono text-[10px] uppercase tracking-[0.1em] sm:text-[11px]">{s.label}</span>
              <span
                aria-hidden
                className={`absolute -bottom-px left-0 h-px ${i < stepIndex ? "w-full bg-fg/50" : i === stepIndex ? "w-full bg-accent" : "w-0"}`}
              />
            </li>
          ))}
        </ol>
      )}

      {saveError && (
        <p role="alert" className="border-l-2 border-warn bg-warn/[0.06] px-4 py-3 text-sm">
          No se pudo guardar en este dispositivo (almacenamiento lleno o bloqueado). La inspección sigue en memoria: no
          cierres la página hasta exportar el reporte.
        </p>
      )}

      {step === "cargando" && <p className="eyebrow">Cargando…</p>}

      {step === "inicio" && insp && (
        <StepShell
          label="Inspección en curso"
          title={insp.name}
          description="Para continuar hay que activar el micrófono y medir el ruido otra vez. La calibración se conserva."
          actions={
            <>
              <Button onClick={goMic} arrow>
                Continuar inspección
              </Button>
              <Button variant="secondary" onClick={() => setStep("crear")}>
                Nueva inspección
              </Button>
            </>
          }
        >
          <div className="grid grid-cols-3 border-y border-line">
            <Readout label="Medidas" value={`${insp.tiles.filter((t) => t.result).length}/${insp.tiles.length}`} className="py-3" />
            <Readout
              label="Para revisar"
              value={insp.tiles.filter((t) => t.result?.verdict === "distinto").length}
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
            persist({
              id: newId(),
              name,
              rows,
              cols,
              createdAt: now,
              updatedAt: now,
              isDemo: false,
              tiles: makeTiles(rows, cols),
            });
            setNoise(null);
            setStep(engine ? "ruido" : "mic");
          }}
        />
      )}

      {step === "mic" && (
        <MicPermission
          index={idx}
          status={status}
          onStart={async () => {
            if (await start()) setStep("ruido");
          }}
        />
      )}

      {step === "ruido" && engine && <NoiseCheck index={idx} engine={engine} onDone={afterNoise} />}

      {step === "firme" && engine && noise && (
        <CalibrationStep index={idx} key="firme" kind="firme" engine={engine} noiseRms={noise.rms} onDone={onFirm} />
      )}
      {step === "hueca" && engine && noise && (
        <CalibrationStep
          index={idx}
          key="hueca"
          kind="hueca"
          engine={engine}
          noiseRms={noise.rms}
          onDone={(h) => onHollow(h)}
          onSkip={() => onHollow(null)}
        />
      )}

      {step === "escanear" && engine && noise && insp && (
        <ScanStep
          index={idx}
          inspection={insp}
          engine={engine}
          noiseRms={noise.rms}
          onChange={persist}
          onRecalibrate={() => {
            setRecalibrating(true);
            setStep("firme");
          }}
        />
      )}

      {(step === "crear" || step === "inicio") && <LimitsNote />}
    </div>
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
