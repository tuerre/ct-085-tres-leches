"use client";
import { useEffect, useState } from "react";

/** Reloj en vivo con hora de Lima (GMT-5). Detalle de "panel de instrumento". */
export function LimaClock({ className = "" }: { className?: string }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const fmt = new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    });
    const tick = () => setNow(fmt.format(new Date()));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return (
    <span className={`eyebrow tnum ${className}`} aria-label="Hora de Lima">
      LIM {now ?? "--:--:--"} <span className="text-dim">GMT−5</span>
    </span>
  );
}
