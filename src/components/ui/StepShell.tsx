import type { ReactNode } from "react";
import { Eyebrow } from "./kit";

/**
 * Estructura de cada paso del asistente:
 * etiqueta + título grande + instrucción corta + instrumento + acciones.
 * En móvil las acciones quedan fijas abajo, al alcance del pulgar.
 */
export function StepShell({
  index,
  label,
  title,
  children,
  description,
  actions,
}: {
  index?: string;
  label: string;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-7">
      <header className="flex flex-col gap-3">
        <Eyebrow index={index}>{label}</Eyebrow>
        <h1 className="display text-[2.6rem] sm:text-6xl">{title}</h1>
        {description && <p className="max-w-lg text-[15px] leading-relaxed text-muted">{description}</p>}
      </header>
      {children}
      {actions && (
        <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-2 border-t border-line bg-bg/90 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
          {actions}
        </div>
      )}
    </section>
  );
}
