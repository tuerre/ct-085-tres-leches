"use client";
/**
 * Panel del asistente IA en el reporte. La IA explica y prioriza; no cambia
 * ningún veredicto. Cada loseta citada es un botón que abre su detalle para
 * que la persona lo verifique. Antes de enviar se avisa qué datos salen.
 */
import { useEffect, useState } from "react";
import {
  buildAssistantInput,
  inputKey,
  nextResult,
  pendingRequests,
  reviewByRules,
  RULES_MODEL,
  verifyOutput,
  type AssistantResult,
  type RetapRequest,
} from "@/lib/assistant";
import { demoRetake } from "@/lib/demo";
import type { Inspection } from "@/lib/types";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/kit";

interface Props {
  inspection: Inspection;
  onResult: (r: AssistantResult) => void;
  onOpenTile: (id: string) => void;
  /** Cambios de la inspección hechos desde el panel (golpes simulados de la demo). */
  onChange: (insp: Inspection) => void;
}

export function AssistantPanel({ inspection, onResult, onOpenTile, onChange }: Props) {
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

  const pending = pendingRequests(inspection);
  const rounds = result?.rounds ?? [];

  /** Revisión por reglas fijas: respaldo cuando no hay IA. */
  const byRules = (why: string | null) => {
    const checked = verifyOutput(reviewByRules(input), input);
    onResult(nextResult(inspection, input, { ...checked, model: RULES_MODEL, usedAI: false }));
    setError(why);
  };

  const ask = async () => {
    if (!enabled) return byRules(null);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/asistente", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(input),
        signal: AbortSignal.timeout(35_000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo obtener el análisis.");
      const r = data as AssistantResult;
      onResult(nextResult(inspection, input, { output: r.output, removed: r.removed, model: r.model, usedAI: true }));
    } catch (e) {
      const why = e instanceof Error && e.name !== "TimeoutError" && e.name !== "TypeError" ? e.message : "No se pudo contactar a la IA.";
      byRules(`${why} Mientras tanto, esta es la revisión sin IA.`);
    } finally {
      setBusy(false);
    }
  };

  const retapAction = (q: RetapRequest) =>
    inspection.isDemo ? (
      <Button variant="secondary" size="md" onClick={() => onChange(demoRetake(inspection, q.loseta, q.puntos))}>
        Simular golpes (datos de prueba)
      </Button>
    ) : (
      <ButtonLink href={`/inspeccion?id=${inspection.id}&loseta=${q.loseta}&puntos=${q.puntos}`} variant="secondary" size="md">
        Golpear {q.loseta}
      </ButtonLink>
    );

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
          <p className="eyebrow !text-accent">{result?.usedAI === false ? "Revisión sin IA" : "Asistente IA"}</p>
          <p className="max-w-xl text-sm text-muted">
            Revisa lo medido, prioriza y pide volver a golpear donde tiene dudas. No cambia ningún veredicto: cada
            afirmación cita una loseta que puedes abrir y verificar.
          </p>
        </div>
        {enabled !== null && input.measured > 0 && (
          <Button variant={result && !stale ? "secondary" : "primary"} size="md" onClick={ask} disabled={busy} className="no-print">
            {busy ? "Analizando…" : result ? (stale ? "Reevaluar" : "Volver a analizar") : enabled ? "Analizar con IA" : "Revisar sin IA"}
          </Button>
        )}
      </div>

      <p className="no-print font-mono text-[11px] text-muted">
        Se envían a Google Gemini solo el nombre del área, los números medidos, los veredictos y tus notas. Nunca el audio.
      </p>

      {enabled === false && (
        <p className="no-print text-sm text-muted">La IA no está configurada en este servidor. Puedes usar la revisión por reglas fijas, sin IA.</p>
      )}
      {enabled && input.measured === 0 && <p className="text-sm text-muted">Mide al menos una loseta para pedir el análisis.</p>}
      {error && (
        <p role="alert" className="no-print border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm">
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

          {input.changes.length > 0 && stale && <Changes items={input.changes} title="Cambió desde el último análisis" />}
          {!stale && rounds.length > 1 && rounds[rounds.length - 1].changes.length > 0 && (
            <Changes items={rounds[rounds.length - 1].changes} title="Qué cambió con los nuevos golpes" />
          )}

          {pending.length > 0 && (
            <div className="flex flex-col gap-2 border border-accent/50 p-4">
              <p className="eyebrow !text-accent">{result.usedAI === false ? "Falta comprobar" : "La IA necesita que compruebes"}</p>
              <ul className="flex flex-col divide-y divide-line">
                {pending.map((q) => (
                  <li key={`${q.loseta}-${q.puntos}`} className="flex flex-col gap-2 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      {chip(q.loseta)}
                      <span className="eyebrow">{q.puntos === "esquinas" ? "golpear las 4 esquinas" : "repetir al centro"}</span>
                    </div>
                    <p className="text-sm">{q.motivo}</p>
                    <div className="no-print">{retapAction(q)}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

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

          {rounds.length > 1 && (
            <details className="text-sm text-muted">
              <summary className="eyebrow cursor-pointer">Cómo se investigó · {rounds.length} vueltas</summary>
              <ol className="mt-2 flex flex-col gap-2 border-l border-line pl-3">
                {rounds.map((r, i) => (
                  <li key={r.createdAt}>
                    <span className="eyebrow">Vuelta {i + 1}</span>
                    {r.changes.map((c) => (
                      <p key={c}>Se midió → {c}</p>
                    ))}
                    <p>
                      {r.requests.length
                        ? `Pidió: ${r.requests.map((q) => `${q.loseta} (${q.puntos})`).join(", ")}.`
                        : "No pidió más golpes."}
                    </p>
                  </li>
                ))}
              </ol>
            </details>
          )}

          <p className="eyebrow !text-[10px]">
            {result.usedAI === false ? "Generado por" : "Redactado por IA ·"} {result.model} ·{" "}
            {new Date(result.createdAt).toLocaleString("es-PE", { dateStyle: "short", timeStyle: "short" })} · verifica
            cada loseta citada antes de decidir
          </p>
        </div>
      )}
    </Panel>
  );
}

function Changes({ items, title }: { items: string[]; title: string }) {
  return (
    <div className="flex flex-col gap-1 border-l-2 border-accent px-3 py-1">
      <p className="eyebrow">{title}</p>
      {items.slice(0, 8).map((c) => (
        <p key={c} className="text-sm">
          {c}
        </p>
      ))}
    </div>
  );
}
