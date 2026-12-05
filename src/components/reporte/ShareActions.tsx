"use client";
/** Sacar el reporte del teléfono: PDF (diálogo de impresión) y WhatsApp. */
import { shareText } from "@/lib/summary";
import type { Inspection } from "@/lib/types";
import { Button } from "@/components/ui/Button";

export function ShareActions({ inspection }: { inspection: Inspection }) {
  const whatsapp = () => {
    // wa.me abre WhatsApp con el texto listo; la persona elige a quién y lo envía.
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText(inspection))}`, "_blank", "noopener,noreferrer");
  };
  return (
    <div className="no-print grid gap-2 sm:flex">
      <Button variant="secondary" size="md" onClick={() => window.print()}>
        Guardar en PDF
      </Button>
      <Button variant="secondary" size="md" onClick={whatsapp}>
        Enviar por WhatsApp
      </Button>
    </div>
  );
}
