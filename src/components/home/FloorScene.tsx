"use client";
/**
 * Corte 3D de un piso (procedural, sin archivos externos):
 * contrapiso → pegamento → cerámica. Bajo una loseta falta pegamento (vacío).
 * Una varilla golpea alternando una loseta firme y la hueca; la onda de la
 * hueca dura más y es más amplia (como su sonido).
 *
 * Listo para un modelo real: pasar `modelUrl` (un .glb en /public) reemplaza
 * la geometría procedural.
 *
 * Las etiquetas van como HTML fuera del canvas (FloorSection): más legibles
 * y accesibles que texto dentro de la escena.
 *
 * Se carga solo en el cliente (next/dynamic, ssr:false) y únicamente cuando
 * la sección entra en pantalla. `active=false` congela el render.
 */
import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Gltf } from "@react-three/drei";
import type { Group, Mesh, MeshBasicMaterial } from "three";

const TILE_W = 1.1;
const GAP = 0.05;
const TILES = 5;
const HOLLOW = 3; // índice de la loseta sin pegamento debajo
const FIRM = 1;
const DEPTH = 2.4;
const CYCLE = 3.2; // segundos por par de golpes

const x0 = -((TILES - 1) * (TILE_W + GAP)) / 2;
const tileX = (i: number) => x0 + i * (TILE_W + GAP);

/** Varilla + ondas. Toda la animación sale del reloj: sin estado de React por cuadro. */
function Tapper({ animate }: { animate: boolean }) {
  const rod = useRef<Group>(null);
  const ring = useRef<Mesh>(null);
  const ringMat = useRef<MeshBasicMaterial>(null);

  useFrame(({ clock }) => {
    if (!rod.current || !ring.current || !ringMat.current) return;
    const t = animate ? clock.getElapsedTime() % CYCLE : CYCLE * 0.75 + 0.05;
    const half = CYCLE / 2;
    const onHollow = t >= half;
    const local = onHollow ? t - half : t;
    const i = onHollow ? HOLLOW : FIRM;
    // Golpe: baja rápido en 0.18 s, sube despacio.
    const lift = local < 0.18 ? 0.5 * (1 - local / 0.18) : Math.min(0.5, (local - 0.18) * 0.9);
    rod.current.position.set(tileX(i) + 0.15, 0.1 + lift, 0.2);
    // Onda: la hueca se expande más y se apaga más lento.
    const since = local - 0.18;
    const life = onHollow ? 1.1 : 0.35;
    const k = since > 0 && since < life ? since / life : 1;
    ring.current.position.set(tileX(i), 0.071, 0.2);
    ring.current.scale.setScalar(0.05 + k * (onHollow ? 0.75 : 0.35));
    ringMat.current.opacity = since > 0 && since < life ? (1 - k) * 0.9 : 0;
    ringMat.current.color.set(onHollow ? "#3ef0e0" : "#ededE8");
  });

  return (
    <>
      <group ref={rod} rotation={[0, 0, -0.5]}>
        <mesh position={[0, 0.9, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 1.8, 12]} />
          <meshStandardMaterial color="#9a9a92" metalness={0.6} roughness={0.35} />
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <sphereGeometry args={[0.045, 16, 12]} />
          <meshStandardMaterial color="#cfcfc8" metalness={0.5} roughness={0.3} />
        </mesh>
      </group>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.92, 1, 48]} />
        <meshBasicMaterial ref={ringMat} transparent depthWrite={false} />
      </mesh>
    </>
  );
}

function ProceduralFloor() {
  return (
    <group>
      {/* Contrapiso */}
      <mesh position={[0, -0.36, 0]} receiveShadow>
        <boxGeometry args={[TILES * (TILE_W + GAP) + 0.4, 0.5, DEPTH + 0.3]} />
        <meshStandardMaterial color="#3a3a36" roughness={0.95} />
      </mesh>
      {/* Pegamento: capa continua salvo bajo la loseta hueca (solo dos puntos). */}
      {Array.from({ length: TILES }, (_, i) =>
        i === HOLLOW ? (
          <group key={i}>
            {[-0.42, 0.42].map((dx) => (
              <mesh key={dx} position={[tileX(i) + dx, -0.05, -0.7]}>
                <boxGeometry args={[0.18, 0.12, 0.5]} />
                <meshStandardMaterial color="#77776e" roughness={1} />
              </mesh>
            ))}
          </group>
        ) : (
          <mesh key={i} position={[tileX(i), -0.05, 0]}>
            <boxGeometry args={[TILE_W + GAP, 0.12, DEPTH]} />
            <meshStandardMaterial color="#77776e" roughness={1} />
          </mesh>
        ),
      )}
      {/* Cerámica */}
      {Array.from({ length: TILES }, (_, i) => (
        <mesh key={i} position={[tileX(i), 0.04, 0]} castShadow>
          <boxGeometry args={[TILE_W, 0.06, DEPTH]} />
          <meshStandardMaterial color="#e2e0d8" roughness={0.25} metalness={0.05} />
        </mesh>
      ))}
    </group>
  );
}

/** Balanceo suave de cámara para dar profundidad sin controles que roben el scroll. */
function Sway({ animate, children }: { animate: boolean; children: React.ReactNode }) {
  const g = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (g.current && animate) g.current.rotation.y = -0.35 + Math.sin(clock.getElapsedTime() * 0.25) * 0.08;
  });
  return (
    <group ref={g} rotation={[0, -0.35, 0]}>
      {children}
    </group>
  );
}

export default function FloorScene({
  active,
  reducedMotion,
  modelUrl,
}: {
  active: boolean;
  reducedMotion: boolean;
  modelUrl?: string;
}) {
  const animate = !reducedMotion;
  return (
    <Canvas
      frameloop={active ? (animate ? "always" : "demand") : "never"}
      dpr={[1, 1.75]}
      camera={{ position: [0, 2.9, 6.6], fov: 34 }}
      onCreated={({ camera }) => camera.lookAt(0, -0.2, 0)}
      gl={{ antialias: true, powerPreference: "low-power" }}
      aria-hidden
    >
      <color attach="background" args={["#0a0a09"]} />
      <ambientLight intensity={0.5} />
      <directionalLight position={[3, 5, 4]} intensity={1.6} />
      <directionalLight position={[-4, 2, -3]} intensity={0.35} color="#3ef0e0" />
      <Sway animate={animate}>
        <group position={[0, -0.1, 0.4]}>
          {modelUrl ? (
            <Suspense fallback={null}>
              <Gltf src={modelUrl} />
            </Suspense>
          ) : (
            <ProceduralFloor />
          )}
          <Tapper animate={animate} />
        </group>
      </Sway>
    </Canvas>
  );
}
