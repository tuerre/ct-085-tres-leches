"use client";
/**
 * Panel del asistente IA en el reporte. La IA explica y prioriza; no cambia
 * ningún veredicto. Cada loseta citada es un botón que abre su detalle para
 * que la persona lo verifique. Antes de enviar se avisa qué datos salen.
 */
import { useEffect, useState } from "react";
import { buildAssistantInput, inputKey, type AssistantResult } from "@/lib/assistant";
import type { Inspection } from "@/lib/types";
import { Button } from "@/components/ui/Button";
import { Panel } from "@/components/ui/kit";

interface Props {
  inspection: Inspection;
  onResult: (r: AssistantResult) => void;
  onOpenTile: (id: string) => void;
}

export function AssistantPanel({ inspection, onResult, onOpenTile }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const result = inspection.assistant;
  const input = buildAssistantInput(inspection);
  const stale = !!result && result.inputKey !== inputKey(input);

  useEffect(() => {
    fetch("/api/asistente")
      .then((r) => r.json())
      .then((d: { enabled: boolean }) => setEnabled(d.enabled))
      .catch(() => setEnabled(false));
  }, []);

  const ask = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/asistente", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo obtener el análisis.");
      // La huella se calcula aquí, sobre los mismos datos que se ven en pantalla.
      onResult({ ...(data as AssistantResult), inputKey: inputKey(input) });
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo obtener el análisis.");
    } finally {
      setBusy(false);
    }
  };

  const chip = (id: string) => (
    <button
      key={id}
      type="button"
      onClick={() => onOpenTile(id)}
      className="border border-line-strong px-1.5 py-0.5 font-mono text-xs transition-colors hover:border-accent hover:text-accent"
      aria-label={`Abrir detalle de ${id}`}
    >
      {id}
    </button>
  );

  return (
    <Panel className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="eyebrow !text-accent">Asistente IA</p>
          <p className="max-w-xl text-sm text-muted">
            Explica y prioriza los resultados medidos. No cambia ningún veredicto: cada afirmación cita una loseta que
            puedes abrir y verificar.
          </p>
        </div>
        {enabled && input.measured > 0 && (
          <Button variant={result && !stale ? "secondary" : "primary"} size="md" onClick={ask} disabled={busy}>
            {busy ? "Analizando…" : result ? "Volver a analizar" : "Analizar con IA"}
          </Button>
        )}
      </div>

      <p className="font-mono text-[11px] text-muted">
        Se envían a Google Gemini solo los números medidos, los veredictos y tus notas. Nunca el audio.
      </p>

      {enabled === false && (
        <p className="text-sm text-muted">El asistente no está configurado en este servidor. El resto del reporte funciona igual.</p>
      )}
      {enabled && input.measured === 0 && <p className="text-sm text-muted">Mide al menos una loseta para pedir el análisis.</p>}
      {error && (
        <p role="alert" className="border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm">
          {error}
        </p>
      )}

      {result && (
        <div className="flex flex-col gap-5" aria-live="polite">
          {stale && (
            <p className="border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm">
              Hay cambios en la inspección desde este análisis (mediciones, decisiones o notas). Vuelve a analizar para
              actualizarlo.
            </p>
          )}
          {result.output.resumen && <p className="text-[15px] leading-relaxed">{result.output.resumen}</p>}

          {result.output.prioridades.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="eyebrow">Prioridades</p>
              <ol className="flex flex-col border-t border-line">
                {result.output.prioridades.map((p, i) => (
                  <li key={i} className="grid grid-cols-[2rem_1fr] gap-3 border-b border-line py-3">
                    <span className="tnum font-mono text-sm text-accent">{String(i + 1).padStart(2, "0")}</span>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap gap-1.5">{p.losetas.map(chip)}</div>
                      <p className="text-sm">{p.motivo}</p>
                      <p className="text-sm text-muted">→ {p.accion}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {result.output.patrones.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="eyebrow">Patrones</p>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm">
                {result.output.patrones.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {result.output.advertencias.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="eyebrow !text-warn">Límites de estos datos</p>
              <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-muted">
                {result.output.advertencias.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {result.removed.length > 0 && (
            <details className="text-sm text-muted">
              <summary className="eyebrow cursor-pointer">Verificación automática · {result.removed.length} ajuste(s)</summary>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
                {result.removed.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </details>
          )}

          <p className="eyebrow !text-[10px]">
            Redactado por IA ({result.model}) ·{" "}
            {new Date(result.createdAt).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })} · verifica
            cada loseta citada antes de decidir
          </p>
        </div>
      )}
    </Panel>
  );
}
