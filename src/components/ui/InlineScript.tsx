"use client";
/**
 * Script en línea que corre antes del primer pintado. En el navegador se marca
 * como texto para que React no avise por renderizar un <script>.
 * Patrón de la guía de Next "preventing-flash-before-hydration".
 */
export function InlineScript({ html }: { html: string }) {
  return (
    <script
      type={typeof window === "undefined" ? "text/javascript" : "text/plain"}
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
