"use client";
/** Red de seguridad: si una pantalla falla, se explica y se puede reintentar. */
import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-24">
      <p className="eyebrow !text-warn">Algo falló</p>
      <h1 className="display text-4xl">Esta pantalla no se pudo mostrar.</h1>
      <p className="text-muted">Tus inspecciones siguen guardadas en este dispositivo. Vuelve a intentarlo.</p>
      <Button onClick={() => retry()}>Reintentar</Button>
      <ButtonLink href="/" variant="secondary">
        Ir al inicio
      </ButtonLink>
    </div>
  );
}
