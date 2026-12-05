"use client";
/**
 * Reporte: mapa, conteos, hallazgos y detalle de cada loseta.
 * Parámetros: ?id=… (inspección; si falta, la actual) y ?loseta=B3 (abre su detalle).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { getCurrentInspection, getInspection, saveInspection } from "@/lib/storage";
import type { Inspection, Tile } from "@/lib/types";
import { TileGrid } from "@/components/inspeccion/TileGrid";
import { Legend, VerdictBadge } from "@/components/inspeccion/verdict";
import { TileDetail } from "@/components/reporte/TileDetail";
import { AssistantPanel } from "@/components/reporte/AssistantPanel";
import type { AssistantResult } from "@/lib/assistant";
import { LimitsNote } from "@/components/ui/LimitsNote";
import { StepShell } from "@/components/ui/StepShell";
import { ButtonLink } from "@/components/ui/Button";
import { ShareActions } from "@/components/reporte/ShareActions";
import { badCornersOf, factsOf, findingLine, findingsOf } from "@/lib/summary";
import { Readout } from "@/components/ui/kit";

export function ReportView() {
  const [insp, setInsp] = useState<Inspection | null | undefined>(undefined);
  const [selected, setSelected] = useState<string | null>(null);
  const [saveError, setSaveError] = useState(false);
  const detailRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    const found = id ? getInspection(id) : getCurrentInspection();
    const tile = params.get("loseta");
    /* eslint-disable react-hooks/set-state-in-effect -- lectura única de localStorage y de la URL al montar */
    setInsp(found);
    setSelected(found && tile && found.tiles.some((t) => t.id === tile) ? tile : null);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const open = useCallback((id: string) => {
    setSelected(id);
    const url = new URL(window.location.href);
    url.searchParams.set("loseta", id);
    window.history.replaceState(null, "", url);
    requestAnimationFrame(() => detailRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);

  const close = () => {
    setSelected(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("loseta");
    window.history.replaceState(null, "", url);
  };

  const saveAssistant = (assistant: AssistantResult) => {
    if (!insp) return;
    const next = { ...insp, assistant };
    setInsp(next);
    setSaveError(!saveInspection(next));
  };

  const updateTile = (tile: Tile) => {
    if (!insp) return;
    const next = { ...insp, tiles: insp.tiles.map((t) => (t.id === tile.id ? tile : t)) };
    setInsp(next);
    setSaveError(!saveInspection(next));
  };

  if (insp === undefined) return <p className="eyebrow">Cargando…</p>;
  if (!insp)
    return (
      <StepShell
        label="Reporte"
        title={
          <>
            Aún no hay
            <br />
            nada que reportar.
          </>
        }
        description="Todavía no hay una inspección guardada en este dispositivo. Puedes iniciar una o ver la demo con datos de prueba."
        actions={
          <>
            <ButtonLink href="/inspeccion">Iniciar inspección</ButtonLink>
            <ButtonLink href="/demo" variant="secondary">
              Ver demo
            </ButtonLink>
          </>
        }
      />
    );

  const active = insp.tiles.filter((t) => !t.excluded);
  const measured = active.filter((t) => t.result);
  const excluded = insp.tiles.length - active.length;
  const count = (v: string) => measured.filter((t) => t.result!.verdict === v).length;
  const findings = findingsOf(insp);
  const tile = insp.tiles.find((t) => t.id === selected) ?? null;

  return (
    <StepShell
      label={insp.isDemo ? "Reporte · datos de prueba" : "Reporte de inspección"}
      title={insp.name}
      description="Toca una loseta del mapa o un hallazgo para ver de dónde sale su resultado, escucharla y registrar tu decisión."
    >
      {insp.isDemo && (
        <div role="note" className="flex flex-col gap-1 border-l-4 border-warn bg-warn/[0.07] px-4 py-3">
          <p className="eyebrow !text-warn">Datos de prueba</p>
          <p className="text-sm">
            Golpes sintéticos generados en el navegador y analizados con el mismo motor que un golpe real. No corresponden
            a ningún piso. Para una inspección real,{" "}
            <Link href="/inspeccion" className="underline underline-offset-4">
              empieza aquí
            </Link>
            .
          </p>
        </div>
      )}
      {saveError && (
        <p role="alert" className="border-l-2 border-warn bg-warn/[0.06] px-4 py-3 text-sm">
          No se pudo guardar el cambio en este dispositivo (almacenamiento lleno o bloqueado).
        </p>
      )}

      <div className="grid grid-cols-2 border-y border-line sm:grid-cols-4">
        <Readout
          label="Medidas"
          value={`${measured.length}/${active.length}`}
          className="py-3"
        />
        <Readout label="Similares" value={count("similar")} tone="ok" className="border-l border-line py-3 pl-4" />
        <Readout label="Dudosas" value={count("dudoso")} tone="warn" className="border-line py-3 sm:border-l sm:pl-4" />
        <Readout label="Para revisar" value={count("distinto")} tone="bad" className="border-l border-line py-3 pl-4" />
      </div>
      {excluded > 0 && (
        <p className="-mt-4 font-mono text-[11px] text-muted">
          {excluded} {excluded === 1 ? "loseta marcada" : "losetas marcadas"} «no aplica» (no cuentan).
        </p>
      )}

      <div className="flex flex-col gap-3">
        <ShareActions inspection={insp} />
        <dl className="grid gap-x-8 sm:grid-cols-2">
          {factsOf(insp).map(([k, v]) => (
            <div key={k} className="flex justify-between gap-4 border-b border-line py-2 text-sm">
              <dt className="text-muted">{k}</dt>
              <dd className="text-right">{v}</dd>
            </div>
          ))}
        </dl>
        <ButtonLink href={`/acta?id=${insp.id}`} variant="ghost" size="md" className="no-print self-start">
          Preparar acta de observaciones
        </ButtonLink>
      </div>

      <div className="flex flex-col gap-4">
        <TileGrid tiles={insp.tiles} cols={insp.cols} selectedId={selected} onSelect={(t) => open(t.id)} />
        <Legend withExcluded={excluded > 0} />
      </div>

      <div ref={detailRef} className="no-print scroll-mt-24">
        {tile && <TileDetail inspection={insp} tile={tile} onChange={updateTile} onClose={close} />}
      </div>

      <AssistantPanel
        inspection={insp}
        onResult={saveAssistant}
        onOpenTile={open}
        onChange={(next) => {
          setInsp(next);
          setSaveError(!saveInspection(next));
        }}
      />

      {findings.length > 0 && (
        <section className="flex flex-col">
          <p className="eyebrow mb-3">Hallazgos · {findings.length}</p>
          <ol className="border-t border-line">
            {findings.map((t) => (
              <li key={t.id} className="border-b border-line">
                <button
                  type="button"
                  onClick={() => open(t.id)}
                  className="grid w-full grid-cols-[3.5rem_1fr_auto] items-start gap-3 py-4 text-left transition-colors hover:bg-surface"
                >
                  <span className="font-mono text-xl tracking-tight">{t.id}</span>
                  <span className="flex flex-col gap-2">
                    <span className="flex flex-wrap items-center gap-2">
                      <VerdictBadge verdict={t.result!.verdict} size="sm" />
                      {t.decision && (
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-fg">
                          · {t.decision === "confirmada" ? "Confirmada" : "Descartada"} por ti
                        </span>
                      )}
                    </span>
                    <span className="text-sm text-muted">{t.result!.reason}</span>
                    {badCornersOf(t).length > 0 && <span className="text-sm">{findingLine(t)}.</span>}
                    {t.note && <span className="text-sm">Nota: {t.note}</span>}
                  </span>
                  <span aria-hidden className="eyebrow pt-1">
                    Ver →
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      <LimitsNote />
    </StepShell>
  );
}
