import type { HitFeatures } from "./audio/features";
import type { Confidence, Group, ReferenceModel, Verdict } from "./audio/classify";
import type { AssistantResult } from "./assistant";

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

export const CORNERS = ["NO", "NE", "SO", "SE"] as const;
export type CornerPos = (typeof CORNERS)[number];
export const CORNER_LABELS: Record<CornerPos, string> = {
  NO: "arriba izquierda",
  NE: "arriba derecha",
  SO: "abajo izquierda",
  SE: "abajo derecha",
};

/** Golpes en las cuatro esquinas: detectan una loseta despegada solo en parte. No pisan la medición central. */
export interface CornerCheck {
  measuredAt: string;
  source: TileResult["source"];
  points: Array<{ pos: CornerPos; verdict: Verdict; distFirm: number; ratio?: number; reason: string }>;
}

export interface Tile {
  id: string;
  row: number;
  col: number;
  result?: TileResult;
  corners?: CornerCheck;
  decision?: UserDecision;
  note?: string;
  /** "No aplica": loseta que no se puede o no se debe golpear (bajo un mueble, inodoro, desagüe). */
  excluded?: boolean;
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
  /** Datos de obra que la persona añadió para el análisis (opcional). */
  context?: string;
  /** Último análisis del asistente IA (texto verificado; no cambia veredictos). */
  assistant?: AssistantResult;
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

/**
 * Orden de recorrido en zigzag: la fila A de izquierda a derecha, la B de
 * derecha a izquierda, etc. Es como se camina realmente sobre un piso.
 */
export function serpentineOrder(tiles: Tile[]): Tile[] {
  return [...tiles].sort((a, b) => {
    if (a.row !== b.row) return a.row - b.row;
    return a.row % 2 === 0 ? a.col - b.col : b.col - a.col;
  });
}

/** Siguiente loseta sin medir (y no excluida) después de `currentId`, en zigzag. */
export function nextPendingTile(tiles: Tile[], currentId: string | null): Tile | null {
  const order = serpentineOrder(tiles);
  const start = currentId ? order.findIndex((t) => t.id === currentId) : -1;
  for (let k = 1; k <= order.length; k++) {
    const t = order[(start + k + order.length) % order.length];
    if (!t.result && !t.excluded) return t;
  }
  return null;
}
