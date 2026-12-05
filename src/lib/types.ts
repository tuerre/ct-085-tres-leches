import type { HitFeatures } from "./audio/features";
import type { Confidence, Group, ReferenceModel, Verdict } from "./audio/classify";

/** Audio compacto (PCM 16 bits en base64, remuestreado) para escucharlo después. */
export interface CompactAudio {
  rate: number;
  b64: string;
}

export interface Spectrum {
  hz: number[];
  db: number[];
}

export interface ReferenceSet {
  hits: HitFeatures[];
  model: ReferenceModel;
  /** Golpe representativo (para escuchar y comparar). */
  audio?: CompactAudio;
  spectrum?: Spectrum;
}

export type UserDecision = "confirmada" | "descartada";

export interface TileResult {
  verdict: Verdict;
  confidence: Confidence;
  margin: number;
  score: number;
  agreement: boolean;
  usedHollow: boolean;
  reason: string;
  distFirm: number;
  distHollow?: number;
  ratio?: number;
  /** Desviaciones con signo por grupo, del golpe mediano respecto a la referencia firme. */
  z: Record<Group, number>;
  /** Características de cada golpe. */
  hits: HitFeatures[];
  hitVerdicts: Verdict[];
  medianIndex: number;
  audio?: CompactAudio;
  spectrum?: Spectrum;
  measuredAt: string;
  /** "microfono" | "archivo" | "demo": de dónde salió la medición. */
  source: "microfono" | "archivo" | "demo";
}

export interface Tile {
  id: string;
  row: number;
  col: number;
  result?: TileResult;
  decision?: UserDecision;
  note?: string;
}

export interface Inspection {
  id: string;
  name: string;
  rows: number;
  cols: number;
  createdAt: string;
  updatedAt: string;
  /** true = datos de prueba (modo demo). Se rotula siempre en la interfaz. */
  isDemo: boolean;
  noiseDb?: number;
  sampleRate?: number;
  firm?: ReferenceSet;
  hollow?: ReferenceSet;
  tiles: Tile[];
}

/** Identificador legible de loseta: fila en letra, columna en número (B3). */
export function tileId(row: number, col: number): string {
  let r = row;
  let s = "";
  do {
    s = String.fromCharCode(65 + (r % 26)) + s;
    r = Math.floor(r / 26) - 1;
  } while (r >= 0);
  return `${s}${col + 1}`;
}

export function makeTiles(rows: number, cols: number): Tile[] {
  const tiles: Tile[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) tiles.push({ id: tileId(r, c), row: r, col: c });
  return tiles;
}
