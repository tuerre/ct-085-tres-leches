"use client";
/**
 * Acta de observaciones: lo que la persona lleva a la constructora.
 * Solo entran como observaciones las losetas que la persona CONFIRMÓ; lo no
 * revisado se lista aparte. Las observaciones escritas y las firmas no se
 * guardan: así la app no almacena datos personales.
 */
import { useEffect, useState } from "react";
import { getCurrentInspection, getInspection } from "@/lib/storage";
import { countsOf, factsOf, findingLine, findingsOf } from "@/lib/summary";
import type { Inspection, Tile } from "@/lib/types";
import { TileGrid } from "@/components/inspeccion/TileGrid";
import { Legend } from "@/components/inspeccion/verdict";
import { ShareActions } from "@/components/reporte/ShareActions";
import { ButtonLink } from "@/components/ui/Button";
import { LimitsNote } from "@/components/ui/LimitsNote";
import { StepShell } from "@/components/ui/StepShell";

export function ActaView() {
  const [insp, setInsp] = useState<Inspection | null | undefined>(undefined);
  const [obs, setObs] = useState("");

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("id");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lectura única de localStorage y de la URL al montar
    setInsp(id ? getInspection(id) : getCurrentInspection());
  }, []);

  if (insp === undefined) return <p className="eyebrow">Cargando…</p>;
  if (!insp)
    return (
      <StepShell label="Acta" title="No hay inspección." description="Haz una inspección o abre la demo con datos de prueba." actions={<ButtonLink href="/demo">Ver demo</ButtonLink>} />
    );

  const c = countsOf(insp);
  const findings = findingsOf(insp);
  const confirmed = findings.filter((t) => t.decision === "confirmada");
  const unreviewed = findings.filter((t) => !t.decision);
  const discarded = findings.filter((t) => t.decision === "descartada");

  return (
    <StepShell label={insp.isDemo ? "Acta · DATOS DE PRUEBA" : "Acta de observaciones"} title={insp.name}>
      {insp.isDemo && (
        <p role="note" className="border-l-4 border-warn px-4 py-3 text-sm">
          <strong>Datos de prueba.</strong> Golpes sintéticos: este documento no corresponde a ningún piso.
        </p>
      )}
      <ShareActions inspection={insp} />
      <dl className="grid gap-x-8 sm:grid-cols-2">
        {factsOf(insp).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 border-b border-line py-2 text-sm">
            <dt className="text-muted">{k}</dt>
            <dd className="text-right">{v}</dd>
          </div>
        ))}
      </dl>
      <p className="text-[15px]">
        Se midieron {c.measured} de {c.total} losetas. Suenan distinto a la referencia: {c.distinto}. Dudosas: {c.dudoso}.
         El inspector confirmó {confirmed.length} y descartó {discarded.length}.
      </p>
      <div className="flex flex-col gap-3">
        <TileGrid tiles={insp.tiles} cols={insp.cols} />
        <Legend withExcluded={c.excluded > 0} />
      </div>

      <Section title={`Observaciones confirmadas · ${confirmed.length}`} tiles={confirmed} empty="Aún no se confirmó ninguna loseta. Ábrela en el reporte y toca «Confirmar hallazgo»." />
      {unreviewed.length > 0 && <Section title={`Pendientes de revisión · ${unreviewed.length}`} tiles={unreviewed} />}
      {discarded.length > 0 && <Section title={`Descartadas por el inspector · ${discarded.length}`} tiles={discarded} />}

      {insp.assistant?.output.resumen && (
        <section className="flex flex-col gap-2">
          <p className="eyebrow">{insp.assistant.usedAI === false ? "Resumen por reglas fijas (sin IA)" : "Resumen redactado por IA y verificado"}</p>
          <p className="text-sm">{insp.assistant.output.resumen}</p>
        </section>
      )}

      <label className="flex flex-col gap-2">
        <span className="eyebrow">Observaciones del inspector (no se guardan)</span>
        <textarea value={obs} onChange={(e) => setObs(e.target.value)} rows={3} maxLength={1000} className="no-print border border-line-strong bg-transparent p-3 text-sm" />
        <span className="hidden min-h-16 whitespace-pre-wrap border border-line-strong p-3 text-sm print:block">{obs}</span>
      </label>

      <div className="mt-8 grid gap-10 sm:grid-cols-2">
        {["Quien inspecciona", "Quien recibe (constructora)"].map((who) => (
          <div key={who} className="flex flex-col gap-1 pt-10">
            <span className="border-t border-fg/60 pt-2 text-sm">{who}</span>
            <span className="text-xs text-muted">Nombre, firma y fecha</span>
          </div>
        ))}
      </div>
      <LimitsNote />
      <ButtonLink href={`/reporte?id=${insp.id}`} variant="secondary" size="md" className="no-print self-start">
        Volver al reporte
      </ButtonLink>
    </StepShell>
  );
}

function Section({ title, tiles, empty }: { title: string; tiles: Tile[]; empty?: string }) {
  return (
    <section className="flex flex-col gap-2">
      <p className="eyebrow">{title}</p>
      {tiles.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="border-t border-line">
          {tiles.map((t) => (
            <li key={t.id} className="flex flex-col gap-1 border-b border-line py-2 text-sm">
              <span className="font-medium">{findingLine(t)}</span>
              <span className="text-muted">{t.result!.reason}</span>
              {t.note && <span>Nota: {t.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
