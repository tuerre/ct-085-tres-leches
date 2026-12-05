"use client";
/**
 * Escena 3D "La obra": un edificio de 5 pisos en construcción, con andamio y
 * grúa torre. Todo es geometría procedural (cajas), sin modelos ni texturas
 * externas, así que no hay licencias de terceros ni descargas pesadas.
 *
 * La historia la manda un solo número, el progreso del scroll (ver obraPlan.ts):
 * el edificio se arma, se "abre" el piso 2 (vista explotada) y se recorren sus
 * losetas en zigzag; las del patrón hueco se encienden en el color de acento.
 *
 * Rendimiento: las piezas repetidas son InstancedMesh (una llamada de dibujo
 * por grupo), la animación vive en useFrame (sin estado de React por cuadro) y
 * `active=false` congela el render cuando la sección no está en pantalla.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Grid } from "@react-three/drei";
import {
  Color,
  Fog,
  Object3D,
  Quaternion,
  Vector3,
  type Group,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
} from "three";
import { themeColor, type Theme } from "@/hooks/useTheme";
import { PHASES, SCAN_ORDER, scannedAt, seg, TILE_COLS, TILE_ROWS } from "./obraPlan";

interface Props {
  /** Progreso del scroll (0–1). Es una función: se lee en cada cuadro sin re-render. */
  progress: () => number;
  active: boolean;
  reducedMotion: boolean;
  theme: Theme;
}

// ---------- Medidas del edificio (metros "de escena") ----------
const H = 1.5; // altura de piso
const STORIES = 5;
const BW = 9; // ancho
const BD = 6.4; // fondo
const SLAB = 0.2;
const COL = 0.32;
const COL_X = [-4.2, -1.4, 1.4, 4.2];
const COL_Z = [-3, 3];
const INSPECTED = 1; // piso que se abre y se recorre
const TILE_PITCH = 0.66;
const TILE_SIZE = 0.62;
const TILE_Y = INSPECTED * H + SLAB + 0.02;
const CRANE_AT: V3 = [-7.4, 0, -6.6];
/** Orientación base de la pluma: apunta por encima del edificio. */
const SLEW_BASE = 2.25;
const MAST_H = 10.2;

type V3 = [number, number, number];
interface Item {
  p: V3;
  s: V3;
  q?: Quaternion;
}

const UP = new Vector3(0, 1, 0);
const NO_ROT = new Quaternion();

/** Barra entre dos puntos (para celosías de grúa y andamio). */
function bar(a: V3, b: V3, t: number): Item {
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const d = vb.clone().sub(va);
  const len = d.length();
  const q = new Quaternion().setFromUnitVectors(UP, d.normalize());
  const m = va.add(vb).multiplyScalar(0.5);
  return { p: [m.x, m.y, m.z], s: [t, len, t], q };
}

/** Pseudoaleatorio estable: el mismo edificio en cada carga. */
const hash = (a: number, b: number) => {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

// ---------- Planos (se calculan una vez) ----------

interface StoryPlan {
  concrete: Item[];
  brick: Item[];
  glass: Item[];
  rebar: Item[];
}

function storyPlan(s: number): StoryPlan {
  const y0 = s * H;
  const concrete: Item[] = [{ p: [0, y0 + SLAB / 2, 0], s: [BW, SLAB, BD] }];
  const brick: Item[] = [];
  const glass: Item[] = [];
  const rebar: Item[] = [];
  const colH = H - SLAB;
  const cols: [number, number][] = [];
  for (const x of COL_X) for (const z of COL_Z) cols.push([x, z]);
  cols.push([-4.2, 0], [4.2, 0]);
  for (const [x, z] of cols) {
    concrete.push({ p: [x, y0 + SLAB + colH / 2, z], s: [COL, colH, COL] });
    // Último piso: columnas a medio hacer, con fierros asomando.
    if (s === STORIES - 1)
      for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]])
        rebar.push({ p: [x + dx, y0 + H + 0.3, z + dz], s: [0.025, 0.6, 0.025] });
  }
  if (s === STORIES - 1) return { concrete, brick, glass, rebar };

  // Muros de ladrillo por paño, entre columnas. Algunos paños quedan abiertos
  // (obra en curso) y otros llevan vidrio.
  const top = y0 + H;
  const base = y0 + SLAB;
  const bays: { a: V3; b: V3 }[] = [];
  for (let i = 0; i < COL_X.length - 1; i++)
    for (const z of COL_Z) bays.push({ a: [COL_X[i], 0, z], b: [COL_X[i + 1], 0, z] });
  for (const x of [-4.2, 4.2])
    bays.push({ a: [x, 0, -3], b: [x, 0, 0] }, { a: [x, 0, 0], b: [x, 0, 3] });

  bays.forEach(({ a, b }, i) => {
    const r = hash(s + 1, i + 1);
    const open = s === STORIES - 2 ? r < 0.55 : r < 0.18;
    if (open) return;
    const alongX = a[2] === b[2];
    const len = Math.abs(alongX ? b[0] - a[0] : b[2] - a[2]) - COL;
    const cx = (a[0] + b[0]) / 2;
    const cz = (a[2] + b[2]) / 2;
    const T = 0.16;
    const box = (u: number, y: number, w: number, h: number): Item => ({
      p: alongX ? [cx + u, y, cz] : [cx, y, cz + u],
      s: alongX ? [w, h, T] : [T, h, w],
    });
    const solid = r > 0.86;
    if (solid) {
      brick.push(box(0, base + (top - base) / 2, len, top - base));
      return;
    }
    const sill = 0.5;
    const lintel = 0.3;
    const jamb = Math.min(0.5, len * 0.2);
    brick.push(box(0, base + sill / 2, len, sill));
    brick.push(box(0, top - lintel / 2, len, lintel));
    const winH = top - lintel - (base + sill);
    const wy = base + sill + winH / 2;
    brick.push(box(-len / 2 + jamb / 2, wy, jamb, winH), box(len / 2 - jamb / 2, wy, jamb, winH));
    if (r > 0.5) glass.push(box(0, wy, len - 2 * jamb, winH));
  });
  return { concrete, brick, glass, rebar };
}

function scaffoldPlan(): { steel: Item[]; wood: Item[] } {
  const steel: Item[] = [];
  const wood: Item[] = [];
  const xs = [-BW / 2 - 0.45, -BW / 2 - 1.25];
  const zs = [-3, -1.5, 0, 1.5, 3];
  const topY = (STORIES - 1) * H + 1.1;
  const t = 0.045;
  for (const x of xs) for (const z of zs) steel.push(bar([x, 0, z], [x, topY, z], t));
  for (let y = 0.75; y <= topY; y += 0.75) {
    for (const x of xs) steel.push(bar([x, y, -3], [x, y, 3], t));
    for (const z of zs) steel.push(bar([xs[0], y, z], [xs[1], y, z], t));
  }
  // Cruces en la cara exterior.
  for (let k = 0; k < STORIES - 1; k++)
    for (let j = 0; j < zs.length - 1; j++) {
      const y = k * H + 0.1;
      const flip = (k + j) % 2 === 0;
      steel.push(bar([xs[1], y, flip ? zs[j] : zs[j + 1]], [xs[1], y + H, flip ? zs[j + 1] : zs[j]], t));
    }
  for (let k = 1; k < STORIES; k++) wood.push({ p: [(xs[0] + xs[1]) / 2, k * H + 0.02, 0], s: [0.78, 0.05, 6.2] });
  return { steel, wood };
}

/** Grúa torre. El mástil queda fijo; la parte de arriba gira (`slew`). */
function cranePlan(): { mast: Item[]; top: Item[]; weight: Item[] } {
  const mast: Item[] = [];
  const w = 0.36;
  const t = 0.07;
  const corners: [number, number][] = [[-w, -w], [w, -w], [w, w], [-w, w]];
  for (const [x, z] of corners) mast.push(bar([x, 0, z], [x, MAST_H, z], t));
  for (let y = 0; y < MAST_H - 0.01; y += 0.72) {
    for (let i = 0; i < 4; i++) {
      const [x1, z1] = corners[i];
      const [x2, z2] = corners[(i + 1) % 4];
      mast.push(bar([x1, y, z1], [x2, y, z2], 0.045));
      mast.push(bar([x1, y, z1], [x2, y + 0.72, z2], 0.04));
    }
  }

  // Coordenadas relativas a la corona (0, MAST_H, 0).
  const top: Item[] = [];
  const weight: Item[] = [];
  const by = 0.3; // cordones inferiores
  const ty = 0.95; // cordón superior
  const jib = -13;
  top.push({ p: [0, 0.12, 0], s: [1.0, 0.25, 1.0] });
  for (const z of [-0.32, 0.32]) top.push(bar([0.6, by, z], [jib, by, z], 0.06));
  top.push(bar([0.6, ty, 0], [jib + 0.6, ty, 0], 0.06));
  for (let x = 0; x > jib; x -= 0.8) {
    for (const z of [-0.32, 0.32]) top.push(bar([x, by, z], [x - 0.4, ty, 0], 0.035), bar([x - 0.4, ty, 0], [x - 0.8, by, z], 0.035));
    top.push(bar([x, by, -0.32], [x, by, 0.32], 0.03));
  }
  // Contrapluma y contrapeso.
  for (const z of [-0.32, 0.32]) top.push(bar([0, by, z], [4.6, by, z], 0.07));
  for (let x = 0.8; x < 4.6; x += 0.9) top.push(bar([x, by, -0.32], [x, by, 0.32], 0.05));
  weight.push({ p: [3.9, by - 0.45, 0], s: [1.1, 1.1, 0.95] });
  // Torreta y tirantes.
  const apex: V3 = [0, 3.1, 0];
  for (const [x, z] of corners) top.push(bar([x * 1.2, 0.25, z * 1.2], apex, 0.06));
  top.push(bar(apex, [jib * 0.5, ty, 0], 0.025), bar(apex, [jib + 0.8, ty, 0], 0.025), bar(apex, [4.4, by, 0], 0.03));
  // Cabina.
  top.push({ p: [-0.75, -0.25, 0.65], s: [0.7, 0.7, 0.7] });
  return { mast, top, weight };
}

// El edificio es fijo: se arma una sola vez al cargar el módulo.
const STORY_PLANS = Array.from({ length: STORIES }, (_, s) => storyPlan(s));
const SCAFFOLD = scaffoldPlan();
const CRANE = cranePlan();

// ---------- Piezas ----------

const tmp = new Object3D();

function Boxes({
  items,
  color,
  roughness = 0.9,
  metalness = 0,
  transparent = false,
  opacity = 1,
  shadows = true,
}: {
  items: Item[];
  color: string;
  roughness?: number;
  metalness?: number;
  transparent?: boolean;
  opacity?: number;
  shadows?: boolean;
}) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    items.forEach((it, i) => {
      tmp.position.set(...it.p);
      tmp.scale.set(...it.s);
      tmp.quaternion.copy(it.q ?? NO_ROT);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh key={items.length} ref={ref} args={[undefined, undefined, items.length]} castShadow={shadows} receiveShadow={shadows}>
      <boxGeometry />
      <meshStandardMaterial
        color={color}
        roughness={roughness}
        metalness={metalness}
        transparent={transparent}
        opacity={opacity}
        depthWrite={!transparent}
      />
    </instancedMesh>
  );
}

interface Palette {
  concrete: string;
  brick: string;
  steel: string;
  wood: string;
  crane: string;
  ceramic: string;
  ok: Color;
  accent: Color;
  accentHex: string;
  bg: string;
  cell: string;
  section: string;
}

function palette(theme: Theme): Palette {
  const dark = theme === "dark";
  const accentHex = themeColor("accent") || "#8b6cff";
  return {
    concrete: dark ? "#77757f" : "#a9a6b0",
    brick: dark ? "#8f4c35" : "#b9694b",
    steel: dark ? "#a9a9b2" : "#8d8d96",
    wood: dark ? "#7a5c3c" : "#9b7650",
    crane: "#f2b33d",
    ceramic: dark ? "#d8d6e0" : "#f4f3f8",
    ok: new Color(themeColor("ok") || "#7be495"),
    accent: new Color(accentHex),
    accentHex,
    bg: themeColor("bg") || (dark ? "#050507" : "#f5f4fb"),
    cell: dark ? "#1e1d28" : "#dcd9ea",
    section: dark ? "#34314a" : "#c3bfdc",
  };
}

/** Piso de losetas del nivel inspeccionado, con el recorrido y la varilla. */
function TileFloor({ pal, read }: { pal: Palette; read: () => { p: number; t: number } }) {
  const tiles = useRef<InstancedMesh>(null);
  const rod = useRef<Group>(null);
  const rings = useRef<(Mesh | null)[]>([]);
  const glows = useRef<(Mesh | null)[]>([]);
  const tapRing = useRef<Mesh>(null);
  const last = useRef(-1);
  const pos = useMemo(
    () =>
      SCAN_ORDER.map(({ row, col }) => [
        (col - (TILE_COLS - 1) / 2) * TILE_PITCH,
        TILE_Y,
        (row - (TILE_ROWS - 1) / 2) * TILE_PITCH,
      ] as V3),
    [],
  );
  const hollowIdx = useMemo(() => SCAN_ORDER.flatMap((tile, i) => (tile.hollow ? [i] : [])), []);
  const base = useMemo(() => new Color(pal.ceramic), [pal.ceramic]);
  const okTint = useMemo(() => base.clone().lerp(pal.ok, 0.22), [base, pal.ok]);
  const c = useMemo(() => new Color(), []);

  useLayoutEffect(() => {
    const m = tiles.current;
    if (!m) return;
    pos.forEach((p, i) => {
      tmp.position.set(...p);
      tmp.scale.set(TILE_SIZE, 0.04, TILE_SIZE);
      tmp.quaternion.copy(NO_ROT);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      m.setColorAt(i, base);
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    m.computeBoundingSphere();
    last.current = -1; // repintar con la nueva paleta
  }, [pos, base]);

  useFrame(() => {
    const m = tiles.current;
    if (!m) return;
    const { p, t } = read();
    const n = scannedAt(p);
    const scanning = p > PHASES.scanStart && n < SCAN_ORDER.length;
    if (n !== last.current) {
      SCAN_ORDER.forEach((tile, i) => m.setColorAt(i, i < n ? (tile.hollow ? pal.accent : okTint) : base));
      last.current = n;
    }
    // Las huecas ya golpeadas "laten".
    const pulse = 0.75 + 0.25 * Math.sin(t * 4);
    for (const i of hollowIdx) if (i < n) m.setColorAt(i, c.copy(pal.accent).multiplyScalar(pulse + 0.15));
    if (m.instanceColor) m.instanceColor.needsUpdate = true;

    // Ondas y brillo sobre las huecas.
    hollowIdx.forEach((i, k) => {
      const gl = glows.current[k];
      if (gl) {
        gl.visible = i < n;
        (gl.material as MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(t * 4 + k);
      }
      const r = rings.current[k];
      if (!r) return;
      r.visible = i < n;
      if (!r.visible) return;
      const f = (t * 0.7 + k * 0.17) % 1;
      r.scale.setScalar(1 + f * 2.4);
      (r.material as MeshBasicMaterial).opacity = 0.75 * (1 - f);
    });

    // Varilla golpeando la loseta actual.
    const cur = Math.min(n, SCAN_ORDER.length - 1);
    const g = rod.current;
    if (g) {
      g.visible = scanning;
      const [x, y, z] = pos[cur];
      const tap = Math.abs(Math.sin(t * 7));
      g.position.set(x, y + 0.04 + tap * 0.35, z);
    }
    const tr = tapRing.current;
    if (tr) {
      tr.visible = scanning;
      const [x, y, z] = pos[cur];
      const f = (t * 7) / Math.PI % 1;
      tr.position.set(x, y + 0.025, z);
      tr.scale.setScalar(0.6 + f * 1.4);
      (tr.material as MeshBasicMaterial).opacity = 0.6 * (1 - f);
    }
  });

  return (
    <group>
      <instancedMesh ref={tiles} args={[undefined, undefined, SCAN_ORDER.length]} receiveShadow>
        <boxGeometry />
        <meshPhysicalMaterial roughness={0.22} clearcoat={0.8} clearcoatRoughness={0.2} />
      </instancedMesh>
      {hollowIdx.map((i, k) => (
        <mesh
          key={`g${i}`}
          ref={(m) => {
            glows.current[k] = m;
          }}
          position={[pos[i][0], TILE_Y + 0.022, pos[i][2]]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <planeGeometry args={[TILE_SIZE, TILE_SIZE]} />
          <meshBasicMaterial color={pal.accentHex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      {hollowIdx.map((i, k) => (
        <mesh
          key={i}
          ref={(m) => {
            rings.current[k] = m;
          }}
          position={[pos[i][0], TILE_Y + 0.03, pos[i][2]]}
          rotation={[-Math.PI / 2, 0, 0]}
          visible={false}
        >
          <ringGeometry args={[0.2, 0.235, 48]} />
          <meshBasicMaterial color={pal.accentHex} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <mesh ref={tapRing} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.18, 0.2, 40]} />
        <meshBasicMaterial color="#ffffff" transparent depthWrite={false} />
      </mesh>
      <group ref={rod} visible={false} rotation={[0.35, 0, -0.35]}>
        <mesh position={[0, 0.72, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 1.4, 10]} />
          <meshStandardMaterial color={pal.steel} metalness={0.8} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.03, 0]} castShadow>
          <sphereGeometry args={[0.055, 16, 12]} />
          <meshStandardMaterial color={pal.steel} metalness={0.8} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}

/** Carga colgada de la grúa: un pallet con cajas de cerámica. */
function Load({ pal }: { pal: Palette }) {
  return (
    <group>
      <mesh position={[0, 0.06, 0]} castShadow>
        <boxGeometry args={[0.95, 0.12, 0.95]} />
        <meshStandardMaterial color={pal.wood} roughness={0.95} />
      </mesh>
      {[-0.22, 0.22].map((x) =>
        [-0.22, 0.22].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.3, z]} castShadow>
            <boxGeometry args={[0.4, 0.36, 0.4]} />
            <meshStandardMaterial color={pal.ceramic} roughness={0.5} />
          </mesh>
        )),
      )}
    </group>
  );
}

function World({ progress, reducedMotion, theme }: Omit<Props, "active">) {
  const pal = useMemo(() => palette(theme), [theme]);
  const stories = STORY_PLANS;
  const scaffold = SCAFFOLD;
  const crane = CRANE;

  const storyRefs = useRef<(Group | null)[]>([]);
  const scaffoldRef = useRef<Group>(null);
  const slew = useRef<Group>(null);
  const trolley = useRef<Group>(null);
  const cable = useRef<Mesh>(null);
  const hook = useRef<Group>(null);
  const smooth = useRef(reducedMotion ? 1 : 0);
  const clock = useRef(0);
  const { camera, size } = useThree();
  const target = useMemo(() => new Vector3(), []);

  /** Lectura para las piezas hijas: progreso suavizado y tiempo. */
  const read = useMemo(() => () => ({ p: smooth.current, t: clock.current }), []);

  useFrame((state, dt) => {
    const goal = reducedMotion ? 1 : progress();
    // Suavizado exponencial: el scroll se siente "con peso" y sin saltos.
    smooth.current += (goal - smooth.current) * (1 - Math.exp(-Math.min(dt, 0.1) * 5));
    if (!reducedMotion) clock.current = state.clock.elapsedTime;
    const p = smooth.current;
    const t = clock.current;

    // Armado piso por piso y vista explotada.
    const ex = seg(p, PHASES.explodeStart, PHASES.explodeEnd);
    storyRefs.current.forEach((g, s) => {
      if (!g) return;
      const a = seg(p, 0.01 + s * 0.045, 0.09 + s * 0.045);
      g.visible = a > 0.001;
      // Vista explotada: los pisos de arriba suben y se corren hacia atrás,
      // para despejar la vista y la luz sobre el piso inspeccionado.
      const k = s > INSPECTED ? ex : 0;
      g.position.set(-k * 2.6, (1 - a) * 4 + k * (5.2 + (s - INSPECTED - 1) * 1.5), -k * 3.4);
    });
    const sc = scaffoldRef.current;
    if (sc) {
      const a = seg(p, 0.17, 0.27);
      sc.visible = a > 0.001;
      sc.scale.y = Math.max(a, 0.001);
    }

    // Grúa: gira, mueve el carro y sube/baja la carga.
    if (slew.current) slew.current.rotation.y = SLEW_BASE + Math.sin(t * 0.12) * 0.3 - p * 0.35;
    const tx = -(7.5 + Math.sin(t * 0.21) * 2.6);
    if (trolley.current) trolley.current.position.x = tx;
    const len = 1.5 + Math.sin(t * 0.29) * 0.5;
    if (cable.current) {
      cable.current.position.set(tx, 0.25 - len / 2, 0);
      cable.current.scale.set(1, len, 1);
    }
    if (hook.current) {
      hook.current.position.set(tx, 0.25 - len, 0);
      hook.current.rotation.z = Math.sin(t * 0.9) * 0.05;
      hook.current.rotation.y = t * 0.15;
    }

    // Cámara: recorrido por tramos según el progreso.
    const K = [
      { p: 0, th: 0.95, r: 25, y: 11, ty: 4.6, tz: 0 },
      { p: PHASES.assembleEnd, th: 0.68, r: 24, y: 12.5, ty: 4.6, tz: 0 },
      { p: PHASES.explodeStart, th: 0.52, r: 22, y: 13, ty: 4.4, tz: 0 },
      { p: PHASES.explodeEnd, th: 0.42, r: 15, y: 13, ty: 2.6, tz: 0 },
      { p: 1, th: 0.34, r: 10.5, y: 12, ty: 1.6, tz: 0.6 },
    ];
    let i = 0;
    while (i < K.length - 2 && p > K[i + 1].p) i++;
    const A = K[i];
    const B = K[i + 1];
    const f = seg(p, A.p, B.p);
    const lerp = (a: number, b: number) => a + (b - a) * f;
    const aspect = size.width / size.height;
    const portrait = aspect < 0.9;
    // En vertical el edificio tiene que caber a lo ancho: la cámara se aleja más
    // cuanto más angosta es la pantalla.
    const far = portrait ? Math.min(2.5, Math.max(1.3, 1.15 / aspect)) : 1;
    const th = lerp(A.th, B.th) + (reducedMotion ? 0 : Math.sin(t * 0.08) * 0.05);
    const r = lerp(A.r, B.r) * far;
    const y = lerp(A.y, B.y) * (portrait ? 1 + (far - 1) * 0.6 : 1);
    // En pantallas anchas el texto va a la izquierda: se mira un punto a la
    // izquierda del edificio para que este quede a la derecha del encuadre.
    const shift = portrait ? 0 : -3.4 * (r / 20);
    // En vertical el texto va abajo: se mira más abajo para subir el edificio.
    const drop = portrait ? 2.2 * far : 0;
    target.set(shift * Math.cos(th), lerp(A.ty, B.ty) - drop, lerp(A.tz, B.tz) - shift * Math.sin(th));
    camera.position.set(target.x + r * Math.sin(th), y, target.z + r * Math.cos(th));
    camera.lookAt(target);
    // La niebla acompaña a la cámara: el fondo se funde con la página sin
    // apagar el edificio cuando la cámara se aleja (pantallas verticales).
    const fog = state.scene.fog as Fog | null;
    if (fog) {
      fog.near = r * 1.1;
      fog.far = r * 2.6;
    }
  });

  return (
    <>
      <fog attach="fog" args={[pal.bg, 28, 62]} />
      <hemisphereLight args={["#ffffff", theme === "dark" ? "#20202a" : "#c9c6d6", theme === "dark" ? 0.55 : 0.9]} />
      <directionalLight
        position={[14, 22, 10]}
        intensity={theme === "dark" ? 2.1 : 2.4}
        castShadow
        shadow-mapSize={size.width < 768 ? [1024, 1024] : [2048, 2048]}
        shadow-camera-left={-16}
        shadow-camera-right={16}
        shadow-camera-top={16}
        shadow-camera-bottom={-16}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0004}
      />
      <directionalLight position={[-10, 6, -8]} intensity={0.6} color={pal.accentHex} />

      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[120, 120]} />
        <shadowMaterial transparent opacity={theme === "dark" ? 0.45 : 0.18} />
      </mesh>
      <Grid
        position={[0, 0.002, 0]}
        infiniteGrid
        cellSize={1}
        sectionSize={5}
        cellThickness={0.6}
        sectionThickness={1}
        cellColor={pal.cell}
        sectionColor={pal.section}
        fadeDistance={48}
        fadeStrength={1.5}
      />

      {stories.map((st, s) => (
        <group
          key={s}
          ref={(g) => {
            storyRefs.current[s] = g;
          }}
          visible={reducedMotion}
        >
          <Boxes items={st.concrete} color={pal.concrete} />
          <Boxes items={st.brick} color={pal.brick} roughness={0.95} />
          <Boxes items={st.glass} color="#9fb6d6" roughness={0.1} metalness={0.2} transparent opacity={0.32} shadows={false} />
          <Boxes items={st.rebar} color="#8a4f33" roughness={0.6} metalness={0.4} />
          {s === INSPECTED && <TileFloor pal={pal} read={read} />}
        </group>
      ))}

      <group ref={scaffoldRef} visible={reducedMotion}>
        <Boxes items={scaffold.steel} color={pal.steel} metalness={0.6} roughness={0.4} />
        <Boxes items={scaffold.wood} color={pal.wood} />
      </group>

      <group position={CRANE_AT}>
        <Boxes items={crane.mast} color={pal.crane} roughness={0.55} metalness={0.2} />
        <group ref={slew} position={[0, MAST_H, 0]}>
          <Boxes items={crane.top} color={pal.crane} roughness={0.55} metalness={0.2} />
          <Boxes items={crane.weight} color={pal.concrete} />
          <group ref={trolley} position={[-7.5, 0.22, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.5, 0.18, 0.7]} />
              <meshStandardMaterial color="#3a3a42" roughness={0.6} />
            </mesh>
          </group>
          <mesh ref={cable}>
            <boxGeometry args={[0.025, 1, 0.025]} />
            <meshStandardMaterial color="#2a2a30" />
          </mesh>
          <group ref={hook}>
            <mesh position={[0, -0.1, 0]} castShadow>
              <boxGeometry args={[0.18, 0.25, 0.12]} />
              <meshStandardMaterial color="#3a3a42" />
            </mesh>
            <group position={[0, -0.85, 0]}>
              <Load pal={pal} />
            </group>
          </group>
        </group>
      </group>
    </>
  );
}

const CAMERA = { fov: 34, position: [18, 10, 20] as V3, near: 0.5, far: 140 };

export default function ObraScene({ progress, active, reducedMotion, theme }: Props) {
  return (
    <Canvas
      shadows
      frameloop={active && !reducedMotion ? "always" : "demand"}
      dpr={[1, 1.6]}
      camera={CAMERA}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      aria-hidden
    >
      <World progress={progress} reducedMotion={reducedMotion} theme={theme} />
      <Invalidate theme={theme} />
    </Canvas>
  );
}

/** Con frameloop "demand" (movimiento reducido o fuera de pantalla), redibuja al cambiar de tema. */
function Invalidate({ theme }: { theme: Theme }) {
  const { invalidate } = useThree();
  useEffect(() => {
    invalidate();
  }, [theme, invalidate]);
  return null;
}
