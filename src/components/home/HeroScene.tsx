"use client";
/**
 * Escena 3D del inicio: dos probetas en corte, lado a lado.
 *   izquierda → loseta FIRME (pegamento completo)
 *   derecha   → loseta HUECA (falta pegamento: queda un vacío)
 * Al golpear, la firme da una onda corta; la hueca "resuena": ondas más
 * amplias y lentas y la loseta vibra un momento. Es ilustrativo (procedural,
 * sin archivos externos) y se puede tocar: cada probeta es clicable.
 *
 * Toda la animación sale del reloj de three.js (useFrame): no hay estado de
 * React por cuadro. `active=false` congela el render (fuera de pantalla).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { Color, type Group, type Mesh, type MeshBasicMaterial } from "three";
import { themeColor, type Theme } from "@/hooks/useTheme";

export type Kind = "firme" | "hueca";

interface Props {
  /** Contadores de golpes: al cambiar, se anima un golpe en esa probeta. */
  taps: Record<Kind, number>;
  onTap: (k: Kind) => void;
  active: boolean;
  reducedMotion: boolean;
  /** Tema actual: al cambiar se releen los colores (ondas). */
  theme: Theme;
}

const W = 1.5; // ancho de la probeta
const D = 1.5; // fondo
const GAP_X = 1.2; // mitad de la separación entre probetas
const TILE_Y = 0.035;
/** Constante fuera del componente: si el objeto cambia en cada render, r3f reaplica la posición inicial. */
const CAMERA = { fov: 30, position: [0, 3, 8.6] as [number, number, number] };

/** Cámara que se aleja en pantallas angostas para que entren las dos probetas. */
function ResponsiveCamera() {
  const { camera, size } = useThree();
  useEffect(() => {
    const aspect = size.width / size.height;
    // Más lejos en pantallas angostas (que entren las dos) y también en las muy
    // anchas (que quede aire para el titular y los paneles).
    const dist = aspect < 0.8 ? 10 : aspect < 1.2 ? 8.6 : aspect < 1.5 ? 9.6 : 9.4;
    camera.position.set(0, dist * 0.36, dist);
    // En escritorio el lienzo ocupa todo el hero: mirar más arriba baja las
    // probetas en pantalla y las aleja del titular (menos en pantallas casi
    // cuadradas, donde los paneles de abajo quedan más cerca).
    camera.lookAt(0, aspect >= 1.5 ? 0.5 : aspect >= 1.2 ? 0.3 : -0.1, 0);
  }, [camera, size]);
  return null;
}

function Specimen({
  kind,
  x,
  readTap,
  onTap,
  animate,
  waveColor,
  slabColor,
}: {
  kind: Kind;
  /** Color del contrapiso (más claro en el tema claro para que no se vea como un bloque negro). */
  slabColor: string;
  x: number;
  /** Instante (reloj de la escena) del último golpe en esta probeta. */
  readTap: () => number;
  onTap: () => void;
  animate: boolean;
  waveColor: string;
}) {
  const hollow = kind === "hueca";
  const root = useRef<Group>(null);
  const tile = useRef<Mesh>(null);
  const rod = useRef<Group>(null);
  const rings = useRef<Array<Mesh | null>>([]);
  const [hover, setHover] = useState(false);
  const color = useMemo(() => new Color(waveColor), [waveColor]);
  const N = hollow ? 4 : 2;

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const since = t - readTap();
    if (root.current) {
      // Flotación suave + leve elevación al pasar el cursor.
      const bob = animate ? Math.sin(t * 0.8 + (hollow ? 1.4 : 0)) * 0.04 : 0;
      const lift = hover ? 0.06 : 0;
      root.current.position.y += (bob + lift - root.current.position.y) * 0.12;
    }
    // Varilla: baja rápido (0.12 s), sube despacio.
    if (rod.current) {
      const down = since >= 0 && since < 0.12 ? since / 0.12 : since >= 0.12 && since < 0.8 ? 1 - (since - 0.12) / 0.68 : 0;
      rod.current.position.y = TILE_Y + 0.04 + (1 - down) * 0.45;
    }
    // Vibración de la loseta: solo la hueca, decae en ~1 s.
    if (tile.current) {
      const s = since - 0.12;
      tile.current.position.y = TILE_Y + (hollow && s > 0 && s < 1.2 ? Math.sin(s * 70) * 0.012 * Math.exp(-s * 3.2) : 0);
    }
    // Ondas: la hueca más amplias, más lentas y más duraderas.
    rings.current.forEach((m, i) => {
      if (!m) return;
      const life = hollow ? 1.6 : 0.45;
      const s = since - 0.12 - i * (hollow ? 0.16 : 0.08);
      const k = s > 0 && s < life ? s / life : 1;
      m.scale.setScalar(0.05 + k * (hollow ? 1.15 : 0.55));
      const mat = m.material as MeshBasicMaterial;
      mat.opacity = s > 0 && s < life ? (1 - k) * (hollow ? 0.95 : 0.7) : 0;
      mat.color.copy(color);
    });
  });

  return (
    <group
      ref={root}
      position={[x, 0, 0]}
      rotation={[0, hollow ? 0.38 : -0.38, 0]}
      onClick={(e) => {
        e.stopPropagation();
        onTap();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
    >
      {/* Contrapiso */}
      <mesh position={[0, -0.32, 0]}>
        <boxGeometry args={[W, 0.5, D]} />
        <meshStandardMaterial color={slabColor} roughness={0.95} />
      </mesh>
      {/* Pegamento: completo en la firme; en la hueca, solo una franja al fondo. */}
      {hollow ? (
        <>
          <mesh position={[-0.55, -0.02, -0.45]}>
            <boxGeometry args={[0.3, 0.1, 0.5]} />
            <meshStandardMaterial color="#b3afa2" roughness={1} />
          </mesh>
          <mesh position={[0.55, -0.02, -0.5]}>
            <boxGeometry args={[0.28, 0.1, 0.4]} />
            <meshStandardMaterial color="#b3afa2" roughness={1} />
          </mesh>
        </>
      ) : (
        <mesh position={[0, -0.02, 0]}>
          <boxGeometry args={[W, 0.1, D]} />
          <meshStandardMaterial color="#b3afa2" roughness={1} />
        </mesh>
      )}
      {/* Vacío: volumen de aire marcado con el color de acento (solo en la hueca). */}
      {hollow && (
        <mesh position={[0, -0.02, 0.18]}>
          <boxGeometry args={[0.78, 0.09, 1.1]} />
          <meshBasicMaterial color={waveColor} transparent opacity={0.16} depthWrite={false} />
        </mesh>
      )}
      {/* Cerámica */}
      <mesh ref={tile} position={[0, TILE_Y, 0]}>
        <boxGeometry args={[W - 0.02, 0.07, D - 0.02]} />
        <meshPhysicalMaterial color="#ecebe5" roughness={0.18} clearcoat={1} clearcoatRoughness={0.15} />
      </mesh>
      {/* Ondas sobre la superficie */}
      {Array.from({ length: N }, (_, i) => (
        <mesh
          key={i}
          ref={(m) => {
            rings.current[i] = m;
          }}
          position={[0, TILE_Y + 0.037, 0.05]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <ringGeometry args={[0.6, 0.64, 64]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      ))}
      {/* Varilla */}
      <group ref={rod} position={[0.12, 0.5, 0.05]} rotation={[0, 0, -0.42]}>
        <mesh position={[0, 0.6, 0]}>
          <cylinderGeometry args={[0.022, 0.022, 1.2, 12]} />
          <meshStandardMaterial color="#a7a7a0" metalness={0.75} roughness={0.3} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.05, 20, 14]} />
          <meshStandardMaterial color="#d6d6cf" metalness={0.6} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}

/** Guarda en refs el instante de cada golpe (del usuario o automático). */
function TapClock({ taps, mark }: { taps: Record<Kind, number>; mark: (k: Kind, t: number) => void }) {
  const clock = useThree((s) => s.clock);
  const prev = useRef(taps);
  useEffect(() => {
    (["firme", "hueca"] as const).forEach((k) => {
      if (taps[k] !== prev.current[k]) mark(k, clock.getElapsedTime());
    });
    prev.current = taps;
  }, [taps, mark, clock]);
  return null;
}

export default function HeroScene({ taps, onTap, active, reducedMotion, theme }: Props) {
  // Colores del tema actual (este componente solo existe en el navegador).
  const accent = themeColor("accent") || "#8b6cff";
  const ink = themeColor("fg") || (theme === "light" ? "#141412" : "#ededE8");
  const slab = theme === "light" ? "#8f8d85" : "#3d3d39";
  const tapTimes = useRef<Record<Kind, number>>({ firme: -99, hueca: -99 });
  const mark = useCallback((k: Kind, t: number) => {
    tapTimes.current[k] = t;
  }, []);
  const readFirm = useCallback(() => tapTimes.current.firme, []);
  const readHollow = useCallback(() => tapTimes.current.hueca, []);
  const [auto, setAuto] = useState(!reducedMotion);

  // Tras un golpe del usuario, la demo automática se pausa 8 s.
  useEffect(() => {
    if (taps.firme + taps.hueca === 0) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- pausa la demo automática tras un golpe real
    setAuto(false);
    const id = setTimeout(() => !reducedMotion && setAuto(true), 8000);
    return () => clearTimeout(id);
  }, [taps, reducedMotion]);

  const animate = !reducedMotion;
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={[1, 1.75]}
      camera={CAMERA}
      gl={{ antialias: true, alpha: true, powerPreference: "low-power" }}
      aria-hidden
    >
      <ResponsiveCamera />
      <TapClock taps={taps} mark={mark} />
      <ambientLight intensity={0.55} />
      <directionalLight position={[3, 6, 4]} intensity={1.8} />
      <directionalLight position={[-5, 2, -2]} intensity={0.5} color={accent} />
      <AutoTapClock enabled={auto && active} mark={mark} />
      <Specimen kind="firme" x={-GAP_X} readTap={readFirm} onTap={() => onTap("firme")} animate={animate} waveColor={ink} slabColor={slab} />
      <Specimen kind="hueca" x={GAP_X} readTap={readHollow} onTap={() => onTap("hueca")} animate={animate} waveColor={accent} slabColor={slab} />
      <ContactShadows position={[0, -0.6, 0]} opacity={0.45} scale={8} blur={2.6} far={1.6} />
    </Canvas>
  );
}

/** Golpes automáticos alternados mientras nadie interactúa (solo visual, sin sonido). */
function AutoTapClock({ enabled, mark }: { enabled: boolean; mark: (k: Kind, t: number) => void }) {
  const next = useRef(1.2);
  const which = useRef<Kind>("firme");
  useFrame(({ clock }) => {
    if (!enabled) return;
    const t = clock.getElapsedTime();
    if (t >= next.current) {
      mark(which.current, t);
      which.current = which.current === "firme" ? "hueca" : "firme";
      next.current = t + (which.current === "firme" ? 2.8 : 1.5);
    } else if (next.current - t > 5) {
      next.current = t + 1; // tras reanudar, no esperar de más
    }
  });
  return null;
}
