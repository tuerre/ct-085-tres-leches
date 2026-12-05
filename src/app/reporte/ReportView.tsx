"use client";
// Reporte provisional (fase 2): mapa y hallazgos. El reporte completo llega en la fase 4.
import { useEffect, useState } from "react";
import { getCurrentInspection } from "@/lib/storage";
import type { Inspection } from "@/lib/types";
import { TileGrid } from "@/components/inspeccion/TileGrid";
import { Legend, VerdictBadge } from "@/components/inspeccion/verdict";
import { LimitsNote } from "@/components/ui/LimitsNote";
import { StepShell } from "@/components/ui/StepShell";
import { ButtonLink } from "@/components/ui/Button";
import { Readout } from "@/components/ui/kit";

export function ReportView() {
  const [insp, setInsp] = useState<Inspection | null | undefined>(undefined);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage al montar
    setInsp(getCurrentInspection());
  }, []);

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
        description="Todavía no hay una inspección guardada en este dispositivo."
        actions={<ButtonLink href="/inspeccion">Iniciar inspección</ButtonLink>}
      />
    );

  const measured = insp.tiles.filter((t) => t.result);
  const count = (v: string) => measured.filter((t) => t.result!.verdict === v).length;
  const findings = measured.filter((t) => t.result!.verdict !== "similar");
  return (
    <StepShell label="Reporte de inspección" title={insp.name}>
      <div className="grid grid-cols-2 border-y border-line sm:grid-cols-4">
        <Readout label="Medidas" value={`${measured.length}/${insp.tiles.length}`} className="py-3" />
        <Readout label="Similares" value={count("similar")} tone="ok" className="border-l border-line py-3 pl-4" />
        <Readout label="Dudosas" value={count("dudoso")} tone="warn" className="border-line py-3 sm:border-l sm:pl-4" />
        <Readout label="Para revisar" value={count("distinto")} tone="bad" className="border-l border-line py-3 pl-4" />
      </div>
      <div className="flex flex-col gap-4">
        <TileGrid tiles={insp.tiles} cols={insp.cols} />
        <Legend />
      </div>
      {findings.length > 0 && (
        <section className="flex flex-col">
          <p className="eyebrow mb-3">Hallazgos · {findings.length}</p>
          <ol className="border-t border-line">
            {findings.map((t) => (
              <li key={t.id} className="grid grid-cols-[3.5rem_1fr] gap-3 border-b border-line py-4">
                <span className="font-mono text-xl tracking-tight">{t.id}</span>
                <div className="flex flex-col gap-2">
                  <VerdictBadge verdict={t.result!.verdict} size="sm" />
                  <p className="text-sm text-muted">{t.result!.reason}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}
      <LimitsNote />
    </StepShell>
  );
}
