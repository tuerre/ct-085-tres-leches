"use client";
/**
 * Si pasan unos segundos sin oír nada, se dice: un golpe muy flojo queda bajo
 * el umbral y, sin este aviso, la persona cree que la app se colgó.
 * Se reinicia cambiando su `key` en cada golpe.
 */
import { useEffect, useState } from "react";

export function SilenceHint({ after = 9000 }: { after?: number }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setShow(true), after);
    return () => clearTimeout(t);
  }, [after]);
  if (!show) return null;
  return (
    <p role="status" className="border-l-2 border-line-strong px-3 py-2 text-sm text-muted">
      ¿Ya golpeaste? No escuché nada. Acerca el teléfono (unos 30 cm), golpea más firme o espera a que baje la bulla.
    </p>
  );
}
