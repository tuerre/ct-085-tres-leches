/** Límites de la herramienta: se muestran en inicio, inspección y reporte. */
export const LIMITS = [
  "Solo detecta diferencias de sonido en cerámicas y porcelanatos.",
  "No evalúa la estructura, la resistencia ni la calidad del material.",
  "Nunca declara que una loseta es «segura»: «similar a la referencia» solo significa que suena parecido.",
  "La decisión final es de la persona que inspecciona. Ante dudas, consulte a un profesional.",
];

export function LimitsNote() {
  return (
    <aside className="border-t border-line pt-5">
      <p className="eyebrow mb-4">Límites de Toc Toc</p>
      <ol className="flex flex-col">
        {LIMITS.map((l, i) => (
          <li key={l} className="grid grid-cols-[2.5rem_1fr] border-b border-line py-3 text-sm text-muted last:border-0">
            <span className="tnum font-mono text-[11px] text-dim">{String(i + 1).padStart(2, "0")}</span>
            <span>{l}</span>
          </li>
        ))}
      </ol>
    </aside>
  );
}
