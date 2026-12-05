"use client";
/**
 * Panel del asistente IA en el reporte. La IA explica y prioriza; no cambia
 * ningún veredicto. Cada loseta citada es un botón que abre su detalle para
 * que la persona lo verifique. Antes de enviar se avisa qué datos salen.
 */
import { useEffect, useRef, useState } from "react";
import {
  buildAssistantInput,
  completeReview,
  findDiscoveries,
  inputKey,
  MAX_CONTEXT,
  nextResult,
  pendingRequests,
  reviewByRules,
  RULES_MODEL,
  verifyOutput,
  type AssistantResult,
  type Discovery,
  type RetapRequest,
} from "@/lib/assistant";
import { demoRetake } from "@/lib/demo";
import { CORNER_LABELS, CORNERS, type Inspection } from "@/lib/types";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Panel } from "@/components/ui/kit";

interface Props {
  inspection: Inspection;
  onResult: (r: AssistantResult) => void;
  onOpenTile: (id: string) => void;
  /** Cambios de la inspección hechos desde el panel (contexto y golpes simulados de la demo). */
  onChange: (insp: Inspection) => void;
}

export function AssistantPanel({ inspection, onResult, onOpenTile, onChange }: Props) {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [context, setContext] = useState(inspection.context ?? "");
  const [reveal, setReveal] = useState(false);
  const discoveryRef = useRef<HTMLDivElement>(null);
  const result = inspection.assistant;
  const withContext = (insp: Inspection): Inspection => ({ ...insp, context: context.trim() || undefined });
  const input = buildAssistantInput(withContext(inspection));
  const stale = !!result && result.inputKey !== inputKey(input);

  useEffect(() => {
    fetch("/api/asistente")
      .then((r) => r.json())
      .then((d: { enabled: boolean }) => setEnabled(d.enabled))
      .catch(() => setEnabled(false));
  }, []);

  // Tras reevaluar, lleva la vista al hallazgo que apareció.
  useEffect(() => {
    if (!reveal || busy) return;
    discoveryRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    setReveal(false); // eslint-disable-line react-hooks/set-state-in-effect -- se consume una sola vez
  }, [reveal, busy]);

  const discoveries = findDiscoveries(inspection);
  const pending = pendingRequests(inspection);
  const rounds = result?.rounds ?? [];

  const saveContext = () => {
    if ((inspection.context ?? "") !== context.trim()) onChange(withContext(inspection));
  };

  const addHint = (hint: string) => {
    const next = context.includes(hint)
      ? context.replace(hint, "").replace(/(\.\s*){2,}/g, ". ").replace(/^[.\s]+|[.\s]+$/g, "")
      : [context.trim(), hint].filter(Boolean).join(". ").slice(0, MAX_CONTEXT);
    setContext(next);
    onChange({ ...inspection, context: next || undefined });
  };

  /** Analiza "target": con IA y, si falla o no está configurada, con reglas fijas. */
  const ask = async (target: Inspection = withContext(inspection)) => {
    const sent = buildAssistantInput(target);
    const finish = (r: { output: AssistantResult["output"]; removed: string[]; model: string; usedAI: boolean }) => {
      onResult(nextResult(target, sent, r));
      if (findDiscoveries(target).length) setReveal(true);
    };
    /** Revisión por reglas fijas: respaldo cuando no hay IA. */
    const byRules = (why: string | null) => {
      const checked = completeReview(verifyOutput(reviewByRules(sent), sent), sent);
      finish({ ...checked, model: RULES_MODEL, usedAI: false });
      setError(why);
    };
    saveContext();
    if (!enabled) return byRules(null);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/asistente", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(sent),
        signal: AbortSignal.timeout(55_000),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "No se pudo obtener el análisis.");
      const r = data as AssistantResult;
      finish({ output: r.output, removed: r.removed, model: r.model, usedAI: true });
    } catch (e) {
      const why = e instanceof Error && e.name === "Error" ? e.message : "No se pudo contactar a la IA.";
      byRules(`${why} Mientras tanto, esta es la revisión sin IA.`);
    } finally {
      setBusy(false);
    }
  };

  /** Demo: da todos los golpes pedidos (sintéticos) y vuelve a analizar, en un toque. */
  const simulate = () => {
    const next = pending.reduce((i, q) => demoRetake(i, q.loseta, q.puntos), withContext(inspection));
    onChange(next);
    void ask(next);
  };

  const retapAction = (q: RetapRequest) =>
    !inspection.isDemo && (
      <ButtonLink href={`/inspeccion?id=${inspection.id}&loseta=${q.loseta}&puntos=${q.puntos}`} variant="primary" size="md">
        Golpear {q.loseta} ahora
      </ButtonLink>
    );

  const label = busy
    ? "Analizando… (unos 10 segundos)"
    : result
      ? stale
        ? "Reevaluar"
        : "Volver a analizar"
      : enabled
        ? "Analizar con IA"
        : "Revisar sin IA";

  const contextBox = (
    <div className="no-print flex flex-col gap-2">
      <label htmlFor="contexto" className="text-sm">
        ¿Algo que la IA deba saber? <span className="text-muted">(opcional)</span>
      </label>
      <div className="flex flex-wrap gap-1.5">
        {HINTS.map((h) => (
          <button
            key={h}
            type="button"
            onClick={() => addHint(h)}
            aria-pressed={context.includes(h)}
            className={`min-h-9 rounded-full border px-3 text-[13px] transition-colors ${context.includes(h) ? "border-accent text-accent" : "border-line-strong text-muted hover:text-fg"}`}
          >
            {context.includes(h) ? "✓ " : "+ "}
            {h}
          </button>
        ))}
      </div>
      <textarea
        id="contexto"
        value={context}
        onChange={(e) => setContext(e.target.value)}
        onBlur={saveContext}
        maxLength={MAX_CONTEXT}
        rows={2}
        placeholder="Ej.: se instaló hace 8 meses sobre contrapiso nuevo; no escribas datos personales."
        className="w-full resize-y border border-line-strong bg-bg px-3 py-2 text-sm placeholder:text-dim focus:border-accent"
      />
    </div>
  );

  const analyze = (
    <Button
      variant={result && !stale ? "secondary" : "primary"}
      size={result && !stale ? "md" : "lg"}
      onClick={() => ask()}
      disabled={busy || enabled === null}
      className="no-print w-full sm:w-auto sm:self-start"
    >
      {label}
    </Button>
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
      <div className="flex flex-col gap-1">
        <p className="eyebrow !text-accent">{result?.usedAI === false ? "Revisión sin IA" : "Asistente IA"}</p>
        <h2 className="text-xl tracking-tight">¿Qué conviene volver a revisar?</h2>
        <p className="max-w-xl text-sm text-muted">
          La IA busca dónde dudar y te pide golpear ahí. No cambia ningún resultado: tú compruebas y decides.
        </p>
      </div>

      {input.measured > 0 && !result && (
        <>
          {contextBox}
          {analyze}
        </>
      )}
      {input.measured > 0 && (
        <p className="no-print -mt-2 font-mono text-[11px] text-muted">
          A Google Gemini solo van el nombre del área, números, resultados, tus notas y lo que escribas aquí. Nunca el audio.
        </p>
      )}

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
          {stale && !busy && (
            <p className="border-l-2 border-warn bg-warn/[0.06] px-3 py-2.5 text-sm">
              Hay cambios en la inspección desde este análisis (mediciones, decisiones o notas). Vuelve a analizar para
              actualizarlo.
            </p>
          )}
          {discoveries.length > 0 && (
            <div ref={discoveryRef} className="flex flex-col gap-3">
              {discoveries.map((d) => (
                <DiscoveryCard key={d.id} found={d} onOpen={() => onOpenTile(d.id)} />
              ))}
            </div>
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
                      {q.porRegla && <span className="eyebrow !text-dim">· añadido por regla fija</span>}
                    </div>
                    <p className="text-sm">{q.motivo}</p>
                    <div className="no-print">{retapAction(q)}</div>
                  </li>
                ))}
              </ul>
              {inspection.isDemo && (
                <>
                  <Button onClick={simulate} disabled={busy} arrow className="no-print">
                    {busy ? "Golpeando y reevaluando…" : "Simular esos golpes y reevaluar"}
                  </Button>
                  <p className="no-print text-xs text-muted">Golpes sintéticos (datos de prueba): no necesitas micrófono.</p>
                </>
              )}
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
          <div className="flex flex-col gap-4 border-t border-line pt-4">
            {contextBox}
            {analyze}
          </div>
        </div>
      )}
    </Panel>
  );
}

const HINTS = ["Instalado hace menos de 1 año", "Zona húmeda (ducha o lavadero)", "Se ve una fisura", "Juntas manchadas"];

/** Lo que no se habría visto sin investigar. Sale de las mediciones, no del texto de la IA. */
function DiscoveryCard({ found, onOpen }: { found: Discovery; onOpen: () => void }) {
  const n = found.corners.length;
  return (
    <div className="flex flex-col gap-4 border-2 border-accent bg-accent/[0.07] p-4 sm:flex-row sm:items-center">
      <div className="grid w-32 shrink-0 grid-cols-2 gap-1 self-center bg-grout p-1" aria-hidden>
        {CORNERS.map((c) => (
          <span
            key={c}
            className={`flex aspect-square items-center justify-center font-mono text-lg ${found.corners.includes(c) ? "bg-bad/25 text-bad" : "bg-surface-2 text-ok"}`}
          >
            {found.corners.includes(c) ? "!" : "✓"}
          </span>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <p className="eyebrow !text-accent">Hallazgo escondido · {found.id}</p>
        <p className="text-xl leading-snug tracking-tight">{found.id} habría pasado como normal.</p>
        <p className="text-sm">
          Al centro suena parecido a la loseta firme. {found.byAI ? "La IA pidió" : "Una regla del programa pidió"} golpear
          sus esquinas y {n} de 4 {n === 1 ? "no suena" : "no suenan"} igual: {found.corners.map((c) => CORNER_LABELS[c as keyof typeof CORNER_LABELS].toLowerCase()).join(" y ")}.
        </p>
        <p className="text-sm text-muted">Por qué se pidió: {found.motivo}</p>
        <button type="button" onClick={onOpen} className="no-print self-start border border-accent px-3 py-2 text-sm hover:bg-accent/10">
          Escuchar y comprobar {found.id} →
        </button>
      </div>
    </div>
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
