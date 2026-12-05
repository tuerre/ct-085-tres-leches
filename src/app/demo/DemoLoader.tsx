"use client";
/**
 * Genera la inspección de muestra (datos de prueba) en el navegador, la guarda
 * con id "demo" y abre su reporte. No toca las inspecciones reales.
 */
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { buildDemoInspection, DEMO_ID } from "@/lib/demo";
import { saveInspection } from "@/lib/storage";

export function DemoLoader() {
  const router = useRouter();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    // Un respiro para que se pinte el mensaje antes del cálculo (≈ 0,5 s).
    const t = setTimeout(() => {
      const ok = saveInspection(buildDemoInspection());
      if (ok) router.replace(`/reporte?id=${DEMO_ID}`);
      else setFailed(true);
    }, 50);
    return () => clearTimeout(t);
  }, [router]);
  return (
    <div className="flex flex-col gap-3" aria-live="polite">
      <p className="eyebrow !text-warn">Datos de prueba</p>
      <p className="text-[15px] text-muted">
        {failed
          ? "No se pudo guardar la demo en este dispositivo (almacenamiento lleno o bloqueado)."
          : "Generando golpes sintéticos y pasándolos por el mismo análisis que un golpe real…"}
      </p>
    </div>
  );
}
