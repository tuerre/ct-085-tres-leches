/**
 * Modo demo: una inspección de DATOS DE PRUEBA para ver la herramienta sin
 * micrófono ni piso. Las señales son sintéticas (src/lib/audio/synth.ts),
 * pero pasan por el MISMO detector, extractor y clasificador que un golpe real:
 * el mapa resultante sale del pipeline, no está escrito a mano.
 *
 * Escenario: baño de 5×6 con una zona hueca en el centro-derecha, una loseta
 * de adherencia parcial y dos losetas "no aplica" (inodoro y desagüe).
 */
import { detectHitsInBuffer, type DetectedHit } from "./audio/onset";
import { buildReferenceSet, calibrationOf, measureTile } from "./audio/measure";
import { addNoise, concat, firmTap, hollowTap, midTap, SR, silence } from "./audio/synth";
import { makeTiles, type Inspection } from "./types";

export const DEMO_ID = "demo";

type Kind = "firme" | "hueca" | "media";

const HOLLOW = new Set(["B4", "B5", "C4", "C5", "C6"]);
const MID = new Set(["D2"]);
const EXCLUDED = new Set(["E1", "A6"]);

function tapOf(kind: Kind, seed: number, amp: number) {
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
    const kind: Kind = HOLLOW.has(t.id) ? "hueca" : MID.has(t.id) ? "media" : "firme";
    const hits = record(kind, 3, 1000 + i * 7);
    if (hits.length < 3) return t;
    return { ...t, result: measureTile(cal, hits.slice(0, 3), "demo") };
  });
  return insp;
}
