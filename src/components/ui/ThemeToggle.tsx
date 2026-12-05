"use client";
import { useTheme } from "@/hooks/useTheme";

/** Interruptor claro/oscuro: dos posiciones con icono (no depende solo del color). */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const [theme, setTheme] = useTheme();
  const light = theme === "light";
  return (
    <button
      type="button"
      onClick={() => setTheme(light ? "dark" : "light")}
      aria-label={light ? "Cambiar a modo oscuro" : "Cambiar a modo claro"}
      title={light ? "Modo oscuro" : "Modo claro"}
      className={`relative inline-flex h-8 w-[3.75rem] shrink-0 items-center rounded-full border border-line-strong bg-surface p-0.5 transition-colors hover:border-fg/40 ${className}`}
    >
      <span
        aria-hidden
        className={`absolute top-0.5 h-[1.625rem] w-[1.625rem] rounded-full bg-fg transition-transform duration-300 ease-out ${
          light ? "translate-x-[1.75rem]" : "translate-x-0"
        }`}
      />
      <span aria-hidden className={`relative z-10 flex h-[1.625rem] w-[1.625rem] items-center justify-center ${light ? "text-muted" : "text-bg"}`}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="currentColor">
          <path d="M13.5 10.2A5.8 5.8 0 015.8 2.5a5.8 5.8 0 107.7 7.7z" />
        </svg>
      </span>
      <span aria-hidden className={`relative z-10 ml-auto flex h-[1.625rem] w-[1.625rem] items-center justify-center ${light ? "text-bg" : "text-muted"}`}>
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.5">
          <circle cx="8" cy="8" r="2.8" fill="currentColor" stroke="none" />
          <path d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1" strokeLinecap="round" />
        </svg>
      </span>
    </button>
  );
}
