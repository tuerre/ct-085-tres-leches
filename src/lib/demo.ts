/**
 * Modo demo: una inspección de DATOS DE PRUEBA para ver la herramienta sin
 * micrófono ni piso. Las señales son sintéticas (src/lib/audio/synth.ts),
 * pero pasan por el MISMO detector, extractor y clasificador que un golpe real:
 * el mapa resultante sale del pipeline, no está escrito a mano.
 *
 * Escenario: baño de 5×6 con una zona hueca en el centro-derecha, una loseta
 * de adherencia parcial y dos losetas "no aplica" (inodoro y desagüe). B3 suena
 * bien al centro pero tiene huecas las esquinas que tocan la zona: solo se
 * descubre si se golpea ahí (lo que pide el asistente).
 */
import { detectHitsInBuffer, type DetectedHit } from "./audio/onset";
import { buildReferenceSet, calibrationOf, measureTile } from "./audio/measure";
import { addNoise, concat, firmTap, hollowTap, midTap, SR, silence } from "./audio/synth";
import { CORNERS, makeTiles, type CornerPos, type Inspection, type Tile } from "./types";

export const DEMO_ID = "demo";

type Kind = "firme" | "hueca" | "media" | "borde";

const HOLLOW = new Set(["B4", "B5", "C4", "C5", "C6"]);
const MID = new Set(["D2"]);
const EXCLUDED = new Set(["E1", "A6"]);
const EDGE = "B3";
/** Esquinas huecas "ocultas": no se ven golpeando al centro. */
const PARTIAL: Record<string, CornerPos[]> = { B3: ["NE", "SE"], D2: ["NO"], D4: ["NO", "NE"] };

/** Centro de una loseta despegada solo en parte: casi firme, con algo de resonancia grave. */
function edgeTap(seed: number, amp: number) {
  const firm = firmTap(seed, amp * 0.9);
  const hollow = hollowTap(seed, amp * 0.1);
  return firm.map((v, i) => v + hollow[i]);
}

function tapOf(kind: Kind, seed: number, amp: number) {
  if (kind === "borde") return edgeTap(seed, amp);
  return kind === "firme" ? firmTap(seed, amp) : kind === "hueca" ? hollowTap(seed, amp) : midTap(seed, amp);
}

/** Graba "n" golpes sintéticos con ruido y los pasa por el detector real. */
function record(kind: Kind, n: number, seed: number): DetectedHit[] {
  const parts: Float32Array[] = [silence(300)];
  for (let i = 0; i < n; i++) {
    parts.push(tapOf(kind, seed * 31 + i, 0.35 + ((seed + i) % 5) * 0.06), silence(250));
  }
  const signal = addNoise(concat(...parts), 0.0015, seed);
  return detectHitsInBuffer(signal, SR).filter((h) => h.status === "ok");
}

export function buildDemoInspection(): Inspection {
  const now = new Date().toISOString();
  const rows = 5;
  const cols = 6;
  const firm = buildReferenceSet(record("firme", 6, 101));
  const hollow = buildReferenceSet(record("hueca", 6, 202));
  const insp: Inspection = {
    id: DEMO_ID,
    name: "Baño de muestra (datos de prueba)",
    rows,
    cols,
    createdAt: now,
    updatedAt: now,
    isDemo: true,
    noiseDb: -62,
    sampleRate: SR,
    firm,
    hollow,
    tiles: makeTiles(rows, cols),
  };
  const cal = calibrationOf(insp)!;
  insp.tiles = insp.tiles.map((t, i) => {
    if (EXCLUDED.has(t.id)) return { ...t, excluded: true };
    const kind = kindOf(t.id);
    const hits = record(kind, 3, 1000 + i * 7);
    if (hits.length < 3) return t;
    return { ...t, result: measureTile(cal, hits.slice(0, 3), "demo") };
  });
  return insp;
}

function kindOf(id: string): Kind {
  return HOLLOW.has(id) ? "hueca" : MID.has(id) ? "media" : id === EDGE ? "borde" : "firme";
}

/**
 * Golpes nuevos SINTÉTICOS sobre una loseta de la demo, para ver la
 * investigación completa sin micrófono. Pasan por el mismo análisis.
 */
export function demoRetake(insp: Inspection, id: string, puntos: "centro" | "esquinas"): Inspection {
  const cal = calibrationOf(insp);
  if (!insp.isDemo || !cal) return insp;
  const now = new Date().toISOString();
  const retake = (t: Tile, index: number): Tile => {
    if (puntos === "centro") {
      const hits = record(kindOf(id), 3, 5000 + index);
      return hits.length < 3 ? t : { ...t, decision: undefined, result: measureTile(cal, hits.slice(0, 3), "demo") };
    }
    const points = CORNERS.map((pos, k) => {
      const kind: Kind = HOLLOW.has(id) || PARTIAL[id]?.includes(pos) ? "hueca" : "firme";
      const r = measureTile(cal, record(kind, 3, 7000 + index * 11 + k).slice(0, 3), "demo");
      return { pos, verdict: r.verdict, distFirm: r.distFirm, ratio: r.ratio, reason: r.reason };
    });
    return { ...t, corners: { measuredAt: now, source: "demo", points } };
  };
  return { ...insp, tiles: insp.tiles.map((t, i) => (t.id === id && !t.excluded ? retake(t, i) : t)) };
}
