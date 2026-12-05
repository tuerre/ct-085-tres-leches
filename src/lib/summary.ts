/**
 * Resúmenes de una inspección calculados en código, para el reporte, el acta y
 * el mensaje de WhatsApp. No incluye audio, notas ni datos personales.
 */
import { referenceQuality } from "./audio/classify";
import { CORNER_LABELS, type Inspection, type Tile } from "./types";

export const badCornersOf = (t: Tile) => t.corners?.points.filter((p) => p.verdict !== "similar") ?? [];

/**
 * Losetas que merecen mención: no suenan como la firme (centro o esquina), o la
 * persona decidió sobre ellas. Lo que confirmó el inspector nunca se pierde,
 * aunque la app la haya medido como similar.
 */
export const findingsOf = (insp: Inspection) =>
  insp.tiles.filter((t) => !t.excluded && t.result && (t.result.verdict !== "similar" || badCornersOf(t).length || t.decision));

export function countsOf(insp: Inspection) {
  const active = insp.tiles.filter((t) => !t.excluded);
  const measured = active.filter((t) => t.result);
  const by = (v: string) => measured.filter((t) => t.result!.verdict === v).length;
  return {
    total: active.length,
    measured: measured.length,
    excluded: insp.tiles.length - active.length,
    similar: by("similar"),
    dudoso: by("dudoso"),
    distinto: by("distinto"),
    confirmed: measured.filter((t) => t.decision === "confirmada").length,
    discarded: measured.filter((t) => t.decision === "descartada").length,
  };
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("es-PE", { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

/** Condiciones de la medición, para que cualquiera sepa de dónde salen los resultados. */
export function factsOf(insp: Inspection): Array<[string, string]> {
  const q = insp.firm ? referenceQuality(insp.firm.hits) : null;
  const sources = new Set(insp.tiles.flatMap((t) => (t.result ? [t.result.source] : [])));
  const SOURCE = { microfono: "micrófono", archivo: "archivos subidos", demo: "datos de prueba" } as const;
  return [
    ["Fecha", formatDate(insp.updatedAt)],
    ["Cuadrícula", `${insp.rows} filas × ${insp.cols} columnas`],
    ["Referencia firme", insp.firm ? `${insp.firm.hits.length} golpes · consistencia ${q!.level}` : "sin calibrar"],
    ["Referencia hueca", insp.hollow ? `${insp.hollow.hits.length} golpes` : "no se usó: menos certeza"],
    ["Ruido de fondo", insp.noiseDb === undefined ? "no medido" : `${Math.round(insp.noiseDb)} dBFS`],
    ["Origen del audio", [...sources].map((s) => SOURCE[s]).join(", ") || "—"],
    ...(insp.context ? [["Contexto indicado", insp.context] as [string, string]] : []),
  ];
}

const WORD = { similar: "similar", dudoso: "dudosa", distinto: "suena distinta" } as const;

export function findingLine(t: Tile): string {
  const bad = badCornersOf(t);
  const corners = bad.length ? `; esquina${bad.length > 1 ? "s" : ""} ${bad.map((p) => CORNER_LABELS[p.pos]).join(", ")} distinta${bad.length > 1 ? "s" : ""}` : "";
  const decision = t.decision ? ` (${t.decision} por el inspector)` : "";
  return `${t.id}: ${WORD[t.result!.verdict]} al centro${corners}${decision}`;
}

/** Texto corto para WhatsApp. */
export function shareText(insp: Inspection): string {
  const c = countsOf(insp);
  const f = findingsOf(insp);
  return [
    `*Toc Toc · ${insp.name}*`,
    insp.isDemo ? "⚠️ DATOS DE PRUEBA (no es un piso real)" : formatDate(insp.updatedAt),
    `Medidas: ${c.measured}/${c.total} · para revisar: ${c.distinto} · dudosas: ${c.dudoso}`,
    ...(f.length ? ["", "Hallazgos:", ...f.slice(0, 15).map((t) => `• ${findingLine(t)}`)] : ["", "Ninguna loseta sonó distinta a la referencia."]),
    ...(f.length > 15 ? [`…y ${f.length - 15} más.`] : []),
    "",
    "Compara sonidos; no garantiza que una loseta esté bien pegada. La decisión es de quien inspecciona.",
  ].join("\n");
}
