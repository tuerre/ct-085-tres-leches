/**
 * Asistente IA: qué se le envía y cómo se verifica lo que devuelve.
 * Funciones puras, compartidas por el navegador y el servidor.
 *
 * Reparto de tareas (art. 2.3):
 *  - El análisis de señal CLASIFICA (similar / dudoso / distinto). La IA no
 *    cambia ningún veredicto.
 *  - La IA EXPLICA y PRIORIZA a partir de esos números, citando losetas.
 *  - Las zonas contiguas se calculan aquí, en código, para que la IA no
 *    invente la geometría del piso.
 *  - Lo que devuelve se verifica: se quitan losetas que no existen y frases
 *    que digan "seguro/segura".
 *
 * Solo se envían números y textos de la inspección: nunca audio.
 */
import { z } from "zod";
import { GROUP_LABELS, GROUPS, type Verdict } from "./audio/classify";
import type { Inspection } from "./types";

export interface AssistantTile {
  id: string;
  verdict: Verdict;
  confidence: string;
  /** Distancia a la referencia firme (desviaciones). */
  distFirm: number;
  /** Cercanía a la hueca 0–1 (solo con referencia hueca). */
  ratio?: number;
  /** false = los 3 golpes se contradicen. */
  agreement: boolean;
  /** Las características que más se alejan de la firme (en desviaciones, con signo). */
  topDiffs: Array<{ feature: string; z: number }>;
  decision?: "confirmada" | "descartada";
  note?: string;
}

export interface AssistantInput {
  name: string;
  rows: number;
  cols: number;
  isDemo: boolean;
  hasHollowRef: boolean;
  firmReferenceHits: number;
  noiseDb?: number;
  total: number;
  measured: number;
  excluded: string[];
  pending: string[];
  tiles: AssistantTile[];
  /** Grupos de losetas contiguas (lado con lado) dudosas o distintas, con al menos una distinta. */
  clusters: string[][];
}

const r2 = (v: number) => Math.round(v * 100) / 100;

export function buildAssistantInput(insp: Inspection): AssistantInput {
  const active = insp.tiles.filter((t) => !t.excluded);
  const measuredTiles = active.filter((t) => t.result);
  const tiles: AssistantTile[] = measuredTiles.map((t) => {
    const r = t.result!;
    const topDiffs = GROUPS.map((g) => ({ feature: GROUP_LABELS[g], z: r2(r.z[g] ?? 0) }))
      .sort((a, b) => Math.abs(b.z) - Math.abs(a.z))
      .slice(0, 2);
    return {
      id: t.id,
      verdict: r.verdict,
      confidence: r.confidence,
      distFirm: r2(r.distFirm),
      ratio: r.ratio === undefined ? undefined : r2(r.ratio),
      agreement: r.agreement,
      topDiffs,
      decision: t.decision,
      note: t.note?.trim() ? t.note.trim().slice(0, 200) : undefined,
    };
  });
  return {
    name: insp.name.slice(0, 60),
    rows: insp.rows,
    cols: insp.cols,
    isDemo: insp.isDemo,
    hasHollowRef: !!insp.hollow,
    firmReferenceHits: insp.firm?.hits.length ?? 0,
    noiseDb: insp.noiseDb === undefined ? undefined : Math.round(insp.noiseDb),
    total: active.length,
    measured: measuredTiles.length,
    excluded: insp.tiles.filter((t) => t.excluded).map((t) => t.id),
    pending: active.filter((t) => !t.result).map((t) => t.id),
    tiles,
    clusters: findClusters(insp),
  };
}

/** Componentes conexos (4 vecinos) de losetas dudosas/distintas que contienen al menos una distinta. */
export function findClusters(insp: Pick<Inspection, "tiles">): string[][] {
  const key = (r: number, c: number) => `${r},${c}`;
  const flagged = new Map<string, { id: string; verdict: Verdict }>();
  for (const t of insp.tiles) {
    const v = t.result?.verdict;
    if (!t.excluded && (v === "distinto" || v === "dudoso")) flagged.set(key(t.row, t.col), { id: t.id, verdict: v });
  }
  const seen = new Set<string>();
  const clusters: string[][] = [];
  for (const t of insp.tiles) {
    const k0 = key(t.row, t.col);
    if (!flagged.has(k0) || seen.has(k0)) continue;
    const stack = [[t.row, t.col]];
    const group: Array<{ id: string; verdict: Verdict }> = [];
    seen.add(k0);
    while (stack.length) {
      const [r, c] = stack.pop()!;
      group.push(flagged.get(key(r, c))!);
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = key(r + dr, c + dc);
        if (flagged.has(k) && !seen.has(k)) {
          seen.add(k);
          stack.push([r + dr, c + dc]);
        }
      }
    }
    if (group.some((g) => g.verdict === "distinto")) clusters.push(group.map((g) => g.id).sort());
  }
  return clusters;
}

/** Respuesta esperada del modelo (se valida antes de mostrarla). */
export const AssistantOutputSchema = z.object({
  resumen: z.string().max(1200),
  prioridades: z
    .array(
      z.object({
        losetas: z.array(z.string().max(8)).max(40),
        motivo: z.string().max(600),
        accion: z.string().max(400),
      }),
    )
    .max(12),
  patrones: z.array(z.string().max(500)).max(8),
  advertencias: z.array(z.string().max(500)).max(8),
});
export type AssistantOutput = z.infer<typeof AssistantOutputSchema>;

export interface AssistantResult {
  output: AssistantOutput;
  /** Cosas que la verificación quitó (se muestran a la persona). */
  removed: string[];
  model: string;
  createdAt: string;
  /** Huella de los datos enviados: si cambian, el análisis queda desactualizado. */
  inputKey: string;
}

const BANNED = /\bsegur[oa]s?\b/i;
const TILE_ID = /\b[A-Z]{1,2}\d{1,2}\b/g;

/**
 * Verificación de lo que devolvió la IA:
 *  - losetas citadas que no están medidas en la inspección → se quitan;
 *  - frases con "seguro/segura" → se quitan (Toc Toc nunca lo afirma);
 *  - prioridades que se quedan sin losetas → se quitan.
 */
export function verifyOutput(out: AssistantOutput, input: AssistantInput): { output: AssistantOutput; removed: string[] } {
  const valid = new Set(input.tiles.map((t) => t.id));
  const known = new Set([...valid, ...input.excluded, ...input.pending]);
  const removed: string[] = [];
  const okText = (s: string, where: string) => {
    if (BANNED.test(s)) {
      removed.push(`Se quitó ${where} porque decía «seguro/segura».`);
      return false;
    }
    const unknown = (s.match(TILE_ID) ?? []).filter((id) => !known.has(id));
    if (unknown.length) {
      removed.push(`Se quitó ${where} porque citaba losetas que no existen (${[...new Set(unknown)].join(", ")}).`);
      return false;
    }
    return true;
  };

  const prioridades = out.prioridades
    .map((p, i) => {
      const bad = p.losetas.filter((id) => !valid.has(id));
      if (bad.length) removed.push(`Prioridad ${i + 1}: se quitaron losetas no medidas (${bad.join(", ")}).`);
      return { ...p, losetas: p.losetas.filter((id) => valid.has(id)) };
    })
    .filter((p, i) => p.losetas.length > 0 && okText(`${p.motivo} ${p.accion}`, `la prioridad ${i + 1}`));

  return {
    output: {
      resumen: okText(out.resumen, "el resumen") ? out.resumen : "",
      prioridades,
      patrones: out.patrones.filter((s, i) => okText(s, `el patrón ${i + 1}`)),
      advertencias: out.advertencias.filter((s, i) => okText(s, `la advertencia ${i + 1}`)),
    },
    removed,
  };
}

/** Huella corta y estable de la entrada (no criptográfica: solo detecta cambios). */
export function inputKey(input: AssistantInput): string {
  const s = JSON.stringify(input);
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}

/** Validación de lo que llega a la ruta del servidor (no confiar en el navegador). */
export const AssistantInputSchema = z.object({
  name: z.string().max(60),
  rows: z.number().int().min(1).max(12),
  cols: z.number().int().min(1).max(12),
  isDemo: z.boolean(),
  hasHollowRef: z.boolean(),
  firmReferenceHits: z.number().int().min(0).max(100),
  noiseDb: z.number().optional(),
  total: z.number().int().min(0).max(144),
  measured: z.number().int().min(0).max(144),
  excluded: z.array(z.string().max(8)).max(144),
  pending: z.array(z.string().max(8)).max(144),
  tiles: z
    .array(
      z.object({
        id: z.string().max(8),
        verdict: z.enum(["similar", "dudoso", "distinto"]),
        confidence: z.string().max(10),
        distFirm: z.number(),
        ratio: z.number().optional(),
        agreement: z.boolean(),
        topDiffs: z.array(z.object({ feature: z.string().max(60), z: z.number() })).max(5),
        decision: z.enum(["confirmada", "descartada"]).optional(),
        note: z.string().max(200).optional(),
      }),
    )
    .max(144),
  clusters: z.array(z.array(z.string().max(8)).max(144)).max(72),
});
