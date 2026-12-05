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
 *  - La IA puede PEDIR golpear de nuevo losetas concretas (centro o esquinas);
 *    qué cambió entre una vuelta y otra se calcula en código.
 *  - Lo que devuelve se verifica: losetas inexistentes, cifras que no están en
 *    las mediciones y afirmaciones que Toc Toc no puede hacer se quitan.
 *  - Si no hay IA (sin clave, sin internet o con error), reglas fijas hacen
 *    una revisión básica, rotulada "sin IA".
 *
 * Solo se envían números y textos de la inspección: nunca audio.
 */
import { z } from "zod";
import { GROUP_LABELS, GROUPS, type Verdict } from "./audio/classify";
import { CORNER_LABELS, type Inspection, type Tile } from "./types";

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
  /** Golpes en las esquinas, si ya se hicieron. */
  corners?: Array<{ pos: string; verdict: Verdict; distFirm: number; ratio?: number }>;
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
  /** Losetas que suenan parecido pero tocan una zona sospechosa: candidatas a revisar en las esquinas. */
  frontier: string[];
  /** Qué cambió desde la vuelta anterior (calculado en código, no por la IA). */
  changes: string[];
  /** Datos de obra que la persona quiso añadir (opcional). Contexto, no medición. */
  context?: string;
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
      corners: t.corners?.points.map((p) => ({
        pos: p.pos,
        verdict: p.verdict,
        distFirm: r2(p.distFirm),
        ratio: p.ratio === undefined ? undefined : r2(p.ratio),
      })),
    };
  });
  const clusters = findClusters(insp);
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
    clusters,
    frontier: findFrontier(insp, clusters),
    changes: insp.assistant ? describeChanges(insp.assistant.snapshot, insp) : [],
    context: insp.context?.trim().slice(0, MAX_CONTEXT) || undefined,
  };
}

export const MAX_CONTEXT = 500;

const badCorners = (t: Tile) => t.corners?.points.filter((p) => p.verdict !== "similar") ?? [];

/** Veredicto que cuenta para ubicar zonas: una esquina rara convierte en "dudoso" un centro similar. */
function zoneVerdict(t: Tile): Verdict | undefined {
  const v = t.result?.verdict;
  if (v === "similar" && badCorners(t).length) return "dudoso";
  return v;
}

/** Losetas "similares" pegadas (lado con lado) a un grupo sospechoso y aún sin revisar en las esquinas. */
export function findFrontier(insp: Pick<Inspection, "tiles">, clusters: string[][]): string[] {
  const inZone = new Set(clusters.flat());
  const zone = insp.tiles.filter((t) => inZone.has(t.id));
  return insp.tiles
    .filter(
      (t) =>
        !t.excluded &&
        t.result?.verdict === "similar" &&
        !t.corners &&
        !inZone.has(t.id) &&
        zone.some((z) => Math.abs(z.row - t.row) + Math.abs(z.col - t.col) === 1),
    )
    // Primero las que, aun siendo "similares", quedaron más cerca del límite.
    .sort((a, b) => b.result!.score - a.result!.score)
    .map((t) => t.id);
}

/** Foto corta de cada loseta medida, para comparar entre vueltas. */
export function snapshotOf(insp: Pick<Inspection, "tiles">): Record<string, string> {
  const out: Record<string, string> = {};
  for (const t of insp.tiles) {
    if (!t.result) continue;
    const corners = t.corners ? `|${t.corners.points.map((p) => `${p.pos}:${p.verdict}`).join(",")}` : "";
    out[t.id] = `${t.result.verdict}@${t.result.measuredAt}${corners}`;
  }
  return out;
}

const SAY: Record<string, string> = { similar: "similar", dudoso: "dudoso", distinto: "distinto" };

/** Cambios medidos entre la foto anterior y la inspección actual. */
export function describeChanges(before: Record<string, string> | undefined, insp: Pick<Inspection, "tiles">): string[] {
  if (!before) return [];
  const now = snapshotOf(insp);
  const out: string[] = [];
  for (const t of insp.tiles) {
    const a = before[t.id];
    const b = now[t.id];
    if (!b || a === b) continue;
    if (!a) {
      out.push(`${t.id}: medida por primera vez (${SAY[t.result!.verdict]}).`);
      continue;
    }
    const [aCenter, aCorners] = a.split("|");
    const [bCenter, bCorners] = b.split("|");
    if (aCenter !== bCenter) out.push(`${t.id}, centro repetido: antes ${SAY[aCenter.split("@")[0]]}, ahora ${SAY[t.result!.verdict]}.`);
    if (aCorners !== bCorners && t.corners) {
      const bad = badCorners(t);
      out.push(
        bad.length
          ? `${t.id}, esquinas: ${bad.map((p) => `${CORNER_LABELS[p.pos]} suena ${SAY[p.verdict]}`).join(", ")}${bad.length < 4 ? "; las demás, similares" : ""}.`
          : `${t.id}, esquinas: las cuatro suenan similares a la referencia.`,
      );
    }
  }
  return out;
}

/** Pedidos de volver a golpear que todavía no se cumplieron. */
export function pendingRequests(insp: Inspection): RetapRequest[] {
  const a = insp.assistant;
  if (!a) return [];
  return (a.output.repetir ?? []).filter((q) => {
    const t = insp.tiles.find((x) => x.id === q.loseta);
    if (!t || t.excluded) return false;
    const done = q.puntos === "esquinas" ? t.corners?.measuredAt : t.result?.measuredAt;
    return !done || done <= a.createdAt;
  });
}

/** Componentes conexos (4 vecinos) de losetas dudosas/distintas que contienen al menos una distinta. */
export function findClusters(insp: Pick<Inspection, "tiles">): string[][] {
  const key = (r: number, c: number) => `${r},${c}`;
  const flagged = new Map<string, { id: string; verdict: Verdict }>();
  for (const t of insp.tiles) {
    const v = zoneVerdict(t);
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

const RetapSchema = z.object({
  loseta: z.string().max(8),
  puntos: z.enum(["centro", "esquinas"]),
  motivo: z.string().max(400),
});
/** porRegla = lo añadió el código, no la IA (se dice así a la persona). */
export type RetapRequest = z.infer<typeof RetapSchema> & { porRegla?: boolean };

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
  repetir: z.array(RetapSchema).max(12).default([]),
});
export type AssistantOutput = z.infer<typeof AssistantOutputSchema>;

export interface AssistantRound {
  createdAt: string;
  model: string;
  changes: string[];
  requests: RetapRequest[];
}

export interface AssistantResult {
  output: AssistantOutput;
  /** Cosas que la verificación quitó (se muestran a la persona). */
  removed: string[];
  model: string;
  createdAt: string;
  /** Huella de los datos enviados: si cambian, el análisis queda desactualizado. */
  inputKey: string;
  /** false = revisión por reglas fijas, sin IA. */
  usedAI?: boolean;
  /** Foto de las mediciones al analizar (para decir qué cambió en la siguiente vuelta). */
  snapshot?: Record<string, string>;
  /** Traza de la investigación: qué cambió y qué se pidió en cada vuelta. */
  rounds?: AssistantRound[];
}

export const RULES_MODEL = "reglas fijas, sin IA";
const MAX_REQUESTS = 3;

const BANNED = /\bsegur[oa]s?\b/i;
/** Toc Toc compara sonidos: no puede afirmar el estado físico del pegado ni mandar a romper. */
const OVERCLAIM =
  /\b(est[aá]n?|se encuentran?)\s+(complet\w+\s+|totalmente\s+|claramente\s+)?(despegad|desprendid|suelt|huec|mal\s+(pegad|adherid|instalad|colocad)|bien\s+(pegad|adherid|instalad|colocad))/i;
const DEMOLISH = /\b(reempl[aá]z|c[aá]mbi[ae]|cambiar(l[ao]s?)?\b|demol|p[ií]ca(r|l)|arr[aá]nc|retirar la(s)? loseta)/i;
const TILE_ID = /\b[A-Z]{1,2}\d{1,2}\b/g;
const NUMBER = /\d+(?:[.,]\d+)?/g;

/** Cifras que sí están en los datos: las de las losetas citadas, más conteos y umbrales. */
function allowedNumbers(input: AssistantInput, cited: Set<string>): number[] {
  const out = [2, 3, 3.5, 4, 0.4, 0.6, 40, 60, 100, 250, 1200];
  out.push(input.total, input.measured, input.rows, input.cols, input.firmReferenceHits, input.excluded.length, input.pending.length);
  if (input.noiseDb !== undefined) out.push(Math.abs(input.noiseDb));
  for (const v of ["similar", "dudoso", "distinto"]) out.push(input.tiles.filter((t) => t.verdict === v).length);
  for (const c of input.clusters) out.push(c.length);
  // Cifras que escribió la propia persona en el contexto: la IA puede citarlas.
  for (const raw of input.context?.match(NUMBER) ?? []) out.push(Number(raw.replace(",", ".")));
  const tiles = cited.size ? input.tiles.filter((t) => cited.has(t.id)) : input.tiles;
  for (const t of tiles) {
    for (const m of [t, ...(t.corners ?? [])]) {
      out.push(m.distFirm);
      if (m.ratio !== undefined) out.push(m.ratio, m.ratio * 100);
    }
    for (const d of t.topDiffs) out.push(Math.abs(d.z));
  }
  return out;
}

/** Cifras del texto que no corresponden a ninguna medición (con la precisión con la que se escribieron). */
export function inventedNumbers(text: string, input: AssistantInput, extra: string[] = []): string[] {
  const cited = new Set([...(text.match(TILE_ID) ?? []), ...extra]);
  const allowed = allowedNumbers(input, cited);
  const found = text.replace(TILE_ID, " ").match(NUMBER) ?? [];
  return found.filter((raw) => {
    const v = Number(raw.replace(",", "."));
    const decimals = raw.split(/[.,]/)[1]?.length ?? 0;
    if (decimals === 0 && v <= 12) return false; // conteos pequeños: "3 golpes", "5 losetas"
    const scale = 10 ** decimals;
    const tol = 0.5 / scale + 0.006;
    // Vale redondear (18,07 → 18,1) o recortar (18,07 → 18,0): no es inventar.
    return !allowed.some((a) => Math.abs(a - v) <= tol || Math.floor(a * scale + 1e-6) / scale === v);
  });
}

/**
 * Verificación de lo que devolvió la IA. Se quita:
 *  - lo que cite losetas inexistentes o cifras que no salen de las mediciones;
 *  - lo que diga "seguro/segura", afirme cómo está el pegado o mande a romper;
 *  - prioridades sobre losetas que midieron "similar" (la IA no reclasifica);
 *  - pedidos de golpear losetas no medidas o esquinas ya hechas.
 */
export function verifyOutput(out: AssistantOutput, input: AssistantInput): { output: AssistantOutput; removed: string[] } {
  const byId = new Map(input.tiles.map((t) => [t.id, t]));
  const known = new Set([...byId.keys(), ...input.excluded, ...input.pending]);
  const removed: string[] = [];
  const okText = (s: string, where: string, cited: string[] = []) => {
    const drop = (why: string) => {
      removed.push(`Se quitó ${where} porque ${why}.`);
      return false;
    };
    if (BANNED.test(s)) return drop("decía «seguro/segura»");
    if (OVERCLAIM.test(s)) return drop("afirmaba cómo está el pegado, y eso el sonido no lo demuestra");
    if (DEMOLISH.test(s)) return drop("mandaba a cambiar o romper sin verificación");
    const unknown = (s.match(TILE_ID) ?? []).filter((id) => !known.has(id));
    if (unknown.length) return drop(`citaba losetas que no existen (${[...new Set(unknown)].join(", ")})`);
    const fake = inventedNumbers(s, input, cited);
    if (fake.length) return drop(`usaba cifras que no están en las mediciones (${fake.join(", ")})`);
    return true;
  };

  const flagged = (id: string) => {
    const t = byId.get(id);
    return !!t && (t.verdict !== "similar" || !!t.corners?.some((c) => c.verdict !== "similar"));
  };
  const prioridades = out.prioridades
    .map((p, i) => {
      const bad = p.losetas.filter((id) => !byId.has(id));
      if (bad.length) removed.push(`Prioridad ${i + 1}: se quitaron losetas no medidas (${bad.join(", ")}).`);
      const fine = p.losetas.filter((id) => byId.has(id) && !flagged(id));
      if (fine.length) removed.push(`Prioridad ${i + 1}: se quitaron losetas que midieron «similar» (${fine.join(", ")}).`);
      return { ...p, losetas: p.losetas.filter(flagged) };
    })
    .filter((p, i) => p.losetas.length > 0 && okText(`${p.motivo} ${p.accion}`, `la prioridad ${i + 1}`, p.losetas));

  const asked = new Set<string>();
  const repetir = out.repetir
    .filter((q) => {
      const t = byId.get(q.loseta);
      const key = `${q.loseta}:${q.puntos}`;
      if (!t || asked.has(key)) {
        if (!t) removed.push(`Se quitó un pedido sobre ${q.loseta}, que no está medida.`);
        return false;
      }
      if (q.puntos === "esquinas" && t.corners) {
        removed.push(`Se quitó el pedido de esquinas de ${q.loseta}: ya se golpearon.`);
        return false;
      }
      asked.add(key);
      return okText(q.motivo, `el pedido sobre ${q.loseta}`, [q.loseta]);
    })
    .slice(0, MAX_REQUESTS);

  return {
    output: {
      resumen: okText(out.resumen, "el resumen") ? out.resumen : "",
      prioridades,
      patrones: out.patrones.filter((s, i) => okText(s, `el patrón ${i + 1}`)),
      advertencias: out.advertencias.filter((s, i) => okText(s, `la advertencia ${i + 1}`)),
      repetir,
    },
    removed,
  };
}

const list = (ids: string[]) => (ids.length > 1 ? `${ids.slice(0, -1).join(", ")} y ${ids[ids.length - 1]}` : ids[0]);
const num = (v: number) => v.toFixed(1).replace(".", ",");

/** Revisión sin IA: mismas reglas de prioridad, redactadas por plantillas. Sirve de respaldo. */
export function reviewByRules(input: AssistantInput): AssistantOutput {
  const byId = new Map(input.tiles.map((t) => [t.id, t]));
  const count = (v: string) => input.tiles.filter((t) => t.verdict === v).length;
  const inCluster = new Set(input.clusters.flat());
  const open = (t: AssistantTile) => t.decision !== "descartada";
  const measure = (t: AssistantTile) =>
    t.ratio !== undefined ? `cercanía a la hueca ${Math.round(t.ratio * 100)} %` : `distancia a la firme ${num(t.distFirm)}`;

  const prioridades: AssistantOutput["prioridades"] = [];
  for (const c of [...input.clusters].sort((a, b) => b.length - a.length)) {
    const ids = c.filter((id) => byId.has(id) && open(byId.get(id)!));
    if (ids.length < 2) continue;
    prioridades.push({
      losetas: ids,
      motivo: `Son losetas contiguas que no suenan como la referencia: ${list(ids)}.`,
      accion: "Revisar la zona completa: juntas, fisuras y un segundo golpeo con mazo de goma.",
    });
  }
  const single = input.tiles.filter((t) => open(t) && t.verdict === "distinto" && !prioridades.some((p) => p.losetas.includes(t.id)));
  for (const t of single.slice(0, 5))
    prioridades.push({ losetas: [t.id], motivo: `${t.id} suena distinta: ${measure(t)}.`, accion: "Repetir los golpes y revisar sus juntas." });
  const doubt = input.tiles.filter((t) => open(t) && t.verdict === "dudoso" && !inCluster.has(t.id));
  if (doubt.length)
    prioridades.push({ losetas: doubt.map((t) => t.id), motivo: `Resultado no concluyente en ${list(doubt.map((t) => t.id))}.`, accion: "Repetir la medición." });

  const repetir: RetapRequest[] = [];
  for (const t of input.tiles)
    if (open(t) && t.verdict === "dudoso" && !t.corners)
      repetir.push({ loseta: t.id, puntos: "esquinas", motivo: `${t.id} quedó dudosa: las esquinas dicen si el problema es solo una parte.` });
  // Las reglas investigan los bordes una sola vez; si no, irían pidiendo todo el piso.
  for (const id of input.tiles.some((t) => t.corners) ? [] : input.frontier)
    repetir.push({ loseta: id, puntos: "esquinas", motivo: `${id} suena bien al centro pero toca una zona sospechosa: conviene mirar sus bordes.` });
  for (const t of input.tiles)
    if (open(t) && !t.agreement) repetir.push({ loseta: t.id, puntos: "centro", motivo: `Los golpes de ${t.id} se contradicen.` });

  const zones = input.clusters.length;
  const partial = input.tiles.filter((t) => t.verdict === "similar" && t.corners?.some((c) => c.verdict !== "similar"));
  return {
    resumen:
      count("distinto") + count("dudoso") + partial.length === 0
        ? `Las ${input.measured} losetas medidas suenan parecido a la referencia.`
        : `Losetas medidas: ${input.measured}. Suenan distinto: ${count("distinto")}. Dudosas: ${count("dudoso")}` +
          (zones ? `. Conviene revisar primero ${zones === 1 ? "una zona contigua" : `${zones} zonas contiguas`}.` : "."),
    prioridades: prioridades.slice(0, 12),
    patrones: [
      ...input.clusters.slice(0, 4).map((c) => `Zona contigua: ${list(c)}.`),
      ...partial.slice(0, 4).map((t) => `${t.id} suena bien al centro pero distinto en alguna esquina: posible falla parcial.`),
    ],
    advertencias: [
      ...(input.isDemo ? ["Son datos de prueba."] : []),
      ...(input.context ? ["La revisión sin IA no interpreta el contexto que escribiste."] : []),
      ...(input.hasHollowRef ? [] : ["No hay referencia hueca: solo se sabe si algo suena distinto a la firme."]),
      ...(input.pending.length ? [`Faltan losetas por medir: ${input.pending.slice(0, 20).join(", ")}.`] : []),
      "«Similar a la referencia» no garantiza que la loseta esté bien pegada.",
    ],
    repetir: repetir.slice(0, MAX_REQUESTS),
  };
}

/**
 * Red de seguridad sobre la respuesta ya verificada de la IA:
 *  - ninguna loseta que suena distinto puede quedar sin prioridad (si el
 *    verificador quitó la frase de la IA, entra una redactada por regla);
 *  - la primera investigación siempre incluye una loseta "frontera": suena bien
 *    al centro pero toca la zona sospechosa, y nadie la volvería a golpear.
 * Todo lo añadido se declara como regla fija.
 */
export function completeReview(
  review: { output: AssistantOutput; removed: string[] },
  input: AssistantInput,
): { output: AssistantOutput; removed: string[] } {
  const removed = [...review.removed];
  let { prioridades, repetir } = review.output as { prioridades: AssistantOutput["prioridades"]; repetir: RetapRequest[] };

  const covered = new Set(prioridades.flatMap((p) => p.losetas));
  const missing = input.tiles
    .filter((t) => t.decision !== "descartada" && (t.verdict === "distinto" || t.corners?.some((c) => c.verdict === "distinto")))
    .map((t) => t.id)
    .filter((id) => !covered.has(id));
  if (missing.length) {
    const added = {
      losetas: missing,
      motivo: `Suenan distinto a la referencia (al centro o en una esquina): ${list(missing)}.`,
      accion: "Revisar estas losetas: juntas, fisuras y un segundo golpeo con mazo de goma.",
    };
    prioridades = (missing.length > 1 ? [added, ...prioridades] : [...prioridades, added]).slice(0, 12);
    removed.push(`Se añadió por regla fija la prioridad de ${list(missing)}: la lista de la IA no la cubría.`);
  }

  const investigated = input.tiles.some((t) => t.corners);
  const edge = input.frontier[0];
  if (edge && !investigated && !repetir.some((q) => q.puntos === "esquinas" && input.frontier.includes(q.loseta))) {
    const added: RetapRequest = {
      loseta: edge,
      puntos: "esquinas",
      motivo: `${edge} suena bien al centro pero toca una zona sospechosa: conviene mirar sus bordes.`,
      porRegla: true,
    };
    repetir = [added, ...repetir].slice(0, MAX_REQUESTS);
  }
  // El modelo a veces copia el nombre interno de un campo entre paréntesis.
  const tidy = (s: string) => s.replace(/\s*\((?:isDemo|distFirm|ratio|agreement|topDiffs|frontier|corners)\)/g, "");
  const { resumen, patrones, advertencias } = review.output;
  return {
    output: { resumen: tidy(resumen), patrones: patrones.map(tidy), advertencias: advertencias.map(tidy), prioridades, repetir },
    removed,
  };
}

export interface Discovery {
  id: string;
  /** Posiciones de las esquinas que no suenan como la referencia. */
  corners: string[];
  byAI: boolean;
  motivo: string;
}

/**
 * Hallazgos que solo existen porque se investigó: al centro sonaba parecido a la
 * firme, se pidió golpear sus esquinas y alguna sonó distinto. Sale de las
 * mediciones y de la traza, no de lo que redacte la IA.
 */
export function findDiscoveries(insp: Inspection): Discovery[] {
  const rounds = insp.assistant?.rounds ?? [];
  return insp.tiles.flatMap((t) => {
    const bad = badCorners(t);
    if (t.excluded || t.result?.verdict !== "similar" || !bad.length) return [];
    for (const r of rounds) {
      const q = r.requests.find((x) => x.loseta === t.id && x.puntos === "esquinas");
      if (q) return [{ id: t.id, corners: bad.map((p) => p.pos), byAI: !q.porRegla && r.model !== RULES_MODEL, motivo: q.motivo }];
    }
    return [];
  });
}

/** Arma el resultado que se guarda, agregando la vuelta a la traza. */
export function nextResult(
  insp: Inspection,
  input: AssistantInput,
  review: { output: AssistantOutput; removed: string[]; model: string; usedAI: boolean },
): AssistantResult {
  const createdAt = new Date().toISOString();
  const rounds = [
    ...(insp.assistant?.rounds ?? []),
    { createdAt, model: review.model, changes: input.changes, requests: review.output.repetir },
  ].slice(-6);
  const result: AssistantResult = { ...review, createdAt, inputKey: "", snapshot: snapshotOf(insp), rounds };
  // La huella se calcula como se verá la inspección ya con este resultado guardado.
  result.inputKey = inputKey(buildAssistantInput({ ...insp, assistant: result }));
  return result;
}

/** Huella corta y estable de la entrada (no criptográfica: solo detecta cambios). */
export function inputKey(input: AssistantInput): string {
  // "changes" depende del análisis anterior, no de las mediciones: no cuenta.
  const s = JSON.stringify({ ...input, changes: undefined });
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
        corners: z
          .array(
            z.object({
              pos: z.string().max(2),
              verdict: z.enum(["similar", "dudoso", "distinto"]),
              distFirm: z.number(),
              ratio: z.number().optional(),
            }),
          )
          .max(4)
          .optional(),
      }),
    )
    .max(144),
  clusters: z.array(z.array(z.string().max(8)).max(144)).max(72),
  frontier: z.array(z.string().max(8)).max(144),
  changes: z.array(z.string().max(300)).max(300),
  context: z.string().max(MAX_CONTEXT).optional(),
});
