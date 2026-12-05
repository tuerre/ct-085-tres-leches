import Link from "next/link";

/**
 * Guía de postura: la distancia y posición del micrófono cambian el sonido
 * más que muchas fallas reales. Hay que mantenerlas iguales en toda la inspección.
 */
export function PostureTip({ compact = false }: { compact?: boolean }) {
  const tips = [
    ["Celular", "a unos 30 cm del punto de golpe, siempre en la misma mano y posición"],
    ["Golpe", "en el centro de la loseta, con la misma fuerza; deja que la varilla rebote"],
    ["Silencio", "sin hablar mientras golpeas; los sonidos que no son golpes se ignoran"],
  ];
  if (compact)
    return (
      <p className="font-mono text-[11px] leading-relaxed text-muted">
        Celular a ~30 cm, misma posición siempre · golpe al centro, misma fuerza.
      </p>
    );
  return (
    <div className="grid grid-cols-[auto_1fr] items-start gap-4 border border-line p-4">
      <svg aria-hidden viewBox="0 0 64 64" className="h-16 w-16 text-muted" fill="none" stroke="currentColor" strokeWidth="1.2">
        <rect x="6" y="46" width="52" height="10" />
        <path d="M18 46v10M30 46v10M42 46v10" strokeOpacity="0.4" />
        <rect x="40" y="8" width="12" height="20" rx="2" />
        <path d="M46 30v12" strokeDasharray="2 3" />
        <path d="M14 12l14 32" strokeWidth="2" />
        <circle cx="28.5" cy="44" r="2" fill="currentColor" />
        <path d="M22 50a8 8 0 0113 0" style={{ stroke: "var(--accent)" }} />
      </svg>
      <ul className="flex flex-col gap-1.5 text-sm">
        {tips.map(([k, v]) => (
          <li key={k}>
            <span className="eyebrow mr-2 !text-fg">{k}</span>
            <span className="text-muted">{v}</span>
          </li>
        ))}
        <li>
          {/* En otra pestaña: así no se pierden los golpes de calibración ya dados. */}
          <Link href="/guia" target="_blank" className="text-accent underline-offset-4 hover:underline">
            Ver la guía visual de golpeo →
          </Link>
        </li>
      </ul>
    </div>
  );
}
