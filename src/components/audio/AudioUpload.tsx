"use client";
/**
 * Subir un archivo de audio (WAV, MP3, M4A…) con uno o varios golpes.
 * Se decodifica en el navegador y pasa por el MISMO detector que el micrófono.
 * Sirve para probar sin piso, para la demo y como respaldo si el micrófono falla.
 */
import { useRef, useState } from "react";
import { decodeAudioFile } from "@/lib/audio/engine";
import { detectHitsInBuffer, type DetectedHit } from "@/lib/audio/onset";

export function AudioUpload({
  onHits,
  label = "Subir audio",
  className = "",
}: {
  onHits: (hits: DetectedHit[]) => void;
  label?: string;
  className?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onFile = async (file: File) => {
    setBusy(true);
    setMsg(null);
    try {
      const { samples, sampleRate } = await decodeAudioFile(file);
      const hits = detectHitsInBuffer(samples, sampleRate);
      const ok = hits.filter((h) => h.status === "ok").length;
      setMsg(
        hits.length === 0
          ? "No se encontraron golpes en el archivo."
          : `${hits.length} golpes detectados en «${file.name}», ${ok} válidos.`,
      );
      onHits(hits);
    } catch {
      setMsg("No se pudo leer el archivo. Prueba con WAV o MP3.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <input
        ref={input}
        type="file"
        accept="audio/*"
        className="sr-only"
        aria-label={label}
        onChange={(e) => e.target.files?.[0] && void onFile(e.target.files[0])}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="eyebrow inline-flex w-fit items-center gap-2 border border-line-strong px-3 py-2.5 transition-colors hover:border-fg/50 hover:!text-fg disabled:opacity-40"
      >
        <svg aria-hidden viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M8 11V2.5M4.5 6L8 2.5 11.5 6M2.5 13.5h11" strokeLinecap="square" />
        </svg>
        {busy ? "Leyendo…" : label}
      </button>
      {msg && (
        <p role="status" className="font-mono text-[11px] text-muted">
          {msg}
        </p>
      )}
    </div>
  );
}
