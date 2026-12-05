/**
 * Validación de precisión con losetas reales. Solo usa resultados medidos:
 * la persona indica la condición real y graba golpes; aquí se cuentan aciertos.
 *
 * Criterio de acierto:
 *   firme → "similar"  ·  hueca → "distinto".
 *   "dudoso" no es acierto ni error: se reporta aparte (la app pidió revisar).
 */
import type { Verdict } from "./audio/classify";

export type Truth = "firme" | "hueca";

/**
 * Unidad de la muestra:
 *  - "loseta": 3 golpes → un veredicto por loseta (igual que en la inspección real).
 *  - "golpe": cada golpe por separado (más exigente, útil para ajustar umbrales).
 */
export type ValidationUnit = "loseta" | "golpe";

export interface ValidationSample {
  n: number;
  /** Ausente en datos antiguos: se toma como "golpe". */
  unit?: ValidationUnit;
  truth: Truth;
  /** Veredicto con la calibración completa (firme + hueca si existe). */
  verdict: Verdict;
  /** Veredicto usando solo la referencia firme (para comparar los dos modos). */
  verdictFirmOnly: Verdict;
  distFirm: number;
  distHollow?: number;
  ratio?: number;
  dominantHz: number;
  centroidHz: number;
  decayMs: number;
  lowBandRatio: number;
  peak: number;
  snrDb: number;
  time: string;
}

export const unitOf = (s: ValidationSample): ValidationUnit => s.unit ?? "golpe";

/** Solo las muestras de una unidad: losetas y golpes no se mezclan en las cifras. */
export function byUnit(samples: ValidationSample[], unit: ValidationUnit): ValidationSample[] {
  return samples.filter((s) => unitOf(s) === unit);
}

export const VALIDATION_GOAL = { perClass: 20, accuracy: 0.8 };

export type Matrix = Record<Truth, Record<Verdict, number>>;

export interface ValidationSummary {
  matrix: Matrix;
  total: number;
  perTruth: Record<Truth, number>;
  /** Aciertos / golpes con decisión (sin dudosos). null si no hay datos. */
  accuracyDecided: number | null;
  /** Aciertos / todos los golpes (dudoso cuenta como no acierto). */
  accuracyAll: number | null;
  dudosoRate: number | null;
  /** Huecas que la app dijo "similar": el error más importante (se escapa un problema). */
  missedHollow: number;
  /** Firmes que la app dijo "distinto": falsa alarma. */
  falseAlarms: number;
  goalReached: boolean;
}

const empty = (): Record<Verdict, number> => ({ similar: 0, dudoso: 0, distinto: 0 });

export function summarize(
  samples: ValidationSample[],
  pick: (s: ValidationSample) => Verdict = (s) => s.verdict,
): ValidationSummary {
  const matrix: Matrix = { firme: empty(), hueca: empty() };
  for (const s of samples) matrix[s.truth][pick(s)]++;
  const correct = matrix.firme.similar + matrix.hueca.distinto;
  const dudoso = matrix.firme.dudoso + matrix.hueca.dudoso;
  const total = samples.length;
  const decided = total - dudoso;
  const perTruth = {
    firme: matrix.firme.similar + matrix.firme.dudoso + matrix.firme.distinto,
    hueca: matrix.hueca.similar + matrix.hueca.dudoso + matrix.hueca.distinto,
  };
  const accuracyDecided = decided > 0 ? correct / decided : null;
  return {
    matrix,
    total,
    perTruth,
    accuracyDecided,
    accuracyAll: total > 0 ? correct / total : null,
    dudosoRate: total > 0 ? dudoso / total : null,
    missedHollow: matrix.hueca.similar,
    falseAlarms: matrix.firme.distinto,
    goalReached:
      perTruth.firme >= VALIDATION_GOAL.perClass &&
      perTruth.hueca >= VALIDATION_GOAL.perClass &&
      total > 0 &&
      correct / total >= VALIDATION_GOAL.accuracy,
  };
}

export const hitsOf = (s: ValidationSummary) => s.matrix.firme.similar + s.matrix.hueca.distinto;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Frase lista para pegar en el README o la presentación. Solo cuenta lo medido. */
export function resultSentence(s: ValidationSummary, unit: ValidationUnit): string {
  if (!s.total) return "Sin muestras reales todavía.";
  const word = plural(s.total, unit, `${unit}s`);
  const small = s.perTruth.firme < VALIDATION_GOAL.perClass || s.perTruth.hueca < VALIDATION_GOAL.perClass;
  return (
    `Toc Toc acertó ${hitsOf(s)} de ${word} (${plural(s.perTruth.firme, "firme", "firmes")} y ${plural(s.perTruth.hueca, "hueca", "huecas")}): ` +
    `${plural(s.missedHollow, "hueca no detectada", "huecas no detectadas")}, ` +
    `${plural(s.falseAlarms, "falsa alarma", "falsas alarmas")} y ` +
    `${plural(s.matrix.firme.dudoso + s.matrix.hueca.dudoso, "dudosa", "dudosas")}.` +
    (small ? " Muestra pequeña: es una cifra preliminar." : "")
  );
}

const CSV_COLUMNS: Array<keyof ValidationSample> = [
  "n",
  "time",
  "unit",
  "truth",
  "verdict",
  "verdictFirmOnly",
  "distFirm",
  "distHollow",
  "ratio",
  "dominantHz",
  "centroidHz",
  "decayMs",
  "lowBandRatio",
  "peak",
  "snrDb",
];

export function toCsv(samples: ValidationSample[]): string {
  const fmt = (v: unknown) =>
    v === undefined || v === null ? "" : typeof v === "number" ? String(Math.round(v * 1000) / 1000) : String(v);
  const rows = samples.map((s) => CSV_COLUMNS.map((c) => fmt(c === "unit" ? unitOf(s) : s[c])).join(","));
  return [CSV_COLUMNS.join(","), ...rows].join("\n");
}
