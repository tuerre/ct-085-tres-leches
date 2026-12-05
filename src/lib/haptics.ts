/**
 * Vibración corta para confirmar sin mirar la pantalla (Android; iOS no la soporta).
 * Se dispara DESPUÉS de cerrar el recorte de 250 ms: cae dentro del periodo
 * refractario del detector y el filtro de forma de golpe la rechazaría igual.
 */
export function buzz(pattern: number | number[] = 18) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(pattern);
  } catch {
    /* sin vibración */
  }
}
