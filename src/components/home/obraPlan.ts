/**
 * Guion de la historia "La obra" (sin three.js, para que la página no cargue
 * la escena 3D solo por leer estos datos).
 *
 * Todo depende de un único progreso p ∈ [0, 1] que sale del scroll:
 *   0.00–0.28  el edificio se arma piso por piso
 *   0.28–0.45  pausa: "se ve perfecto"
 *   0.45–0.65  vista explotada: se levantan los pisos de arriba
 *   0.65–0.95  recorrido de losetas del piso abierto
 * Las losetas "huecas" son un PATRÓN ILUSTRATIVO, no mediciones.
 */

export const TILE_COLS = 12;
export const TILE_ROWS = 8;

/** Zona hueca contigua (abajo a la derecha) y dos aisladas. */
const HOLLOW = new Set(["5,8", "5,9", "6,8", "6,9", "6,10", "5,10", "1,2", "6,3"]);

export interface PlanTile {
  row: number;
  col: number;
  hollow: boolean;
}

/** Losetas en orden de recorrido: zigzag por filas, como en la inspección real. */
export const SCAN_ORDER: PlanTile[] = (() => {
  const out: PlanTile[] = [];
  for (let r = 0; r < TILE_ROWS; r++) {
    for (let k = 0; k < TILE_COLS; k++) {
      const c = r % 2 === 0 ? k : TILE_COLS - 1 - k;
      out.push({ row: r, col: c, hollow: HOLLOW.has(`${r},${c}`) });
    }
  }
  return out;
})();

export const PHASES = { assembleEnd: 0.28, explodeStart: 0.45, explodeEnd: 0.65, scanStart: 0.65, scanEnd: 0.95 };

export const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** Interpolación suave entre a y b (0 antes, 1 después). */
export const seg = (p: number, a: number, b: number) => {
  const t = clamp01((p - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Cuántas losetas se golpearon al progreso p. */
export const scannedAt = (p: number) => Math.floor(seg(p, PHASES.scanStart, PHASES.scanEnd) * SCAN_ORDER.length + 1e-6);

/** Índice del texto que acompaña a cada tramo. */
export const captionAt = (p: number) => (p < 0.22 ? 0 : p < PHASES.explodeStart ? 1 : p < PHASES.scanStart ? 2 : 3);
