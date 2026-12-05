/**
 * POST /api/asistente: recibe los números medidos de una inspección (nunca
 * audio), pide a Gemini un resumen priorizado y lo VERIFICA antes de
 * devolverlo. GET indica si el asistente está configurado.
 */
import { AssistantInputSchema, AssistantOutputSchema, completeReview, inputKey, verifyOutput, type AssistantResult } from "@/lib/assistant";
import { askWithFallback, GEMINI_MODEL, GeminiError } from "./gemini";

/** Segundos que el hosting debe permitir a esta función (Gemini puede tardar). */
export const maxDuration = 60;

export async function GET() {
  return Response.json({ enabled: !!process.env.GEMINI_TOKEN, model: GEMINI_MODEL });
}

/** Freno simple para que un enlace público no vacíe la cuota: por instancia y en memoria. */
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 12;
const MAX_BYTES = 120_000;
let recent: number[] = [];

/**
 * Respuestas ya dadas por la IA para datos idénticos (la demo es igual para
 * todos): se responde al instante sin gastar cuota. En memoria, por instancia.
 */
const cache = new Map<string, AssistantResult>();
const CACHE_SIZE = 60;

export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES)
    return Response.json({ error: "La inspección es demasiado grande para analizarla." }, { status: 413 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const input = AssistantInputSchema.safeParse(body);
  if (!input.success) return Response.json({ error: "Datos de inspección inválidos." }, { status: 400 });
  if (input.data.measured === 0) return Response.json({ error: "Mide al menos una loseta antes de pedir el análisis." }, { status: 400 });

  const key = JSON.stringify(input.data);
  const saved = cache.get(key);
  if (saved) return Response.json(saved);

  const now = Date.now();
  recent = recent.filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_PER_WINDOW)
    return Response.json({ error: "Demasiados análisis seguidos. Prueba en un minuto." }, { status: 429 });
  recent.push(now);

  try {
    const { raw, model } = await askWithFallback(input.data);
    const parsed = AssistantOutputSchema.safeParse(raw);
    if (!parsed.success) return Response.json({ error: "El asistente devolvió un formato inesperado." }, { status: 502 });
    const { output, removed } = completeReview(verifyOutput(parsed.data, input.data), input.data);
    const result: AssistantResult = {
      output,
      removed,
      model,
      usedAI: true,
      createdAt: new Date().toISOString(),
      inputKey: inputKey(input.data),
    };
    cache.set(key, result);
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
    return Response.json(result);
  } catch (err) {
    if (err instanceof GeminiError) return Response.json({ error: err.message }, { status: err.status });
    console.error("Error del asistente", err);
    return Response.json({ error: "No se pudo contactar al asistente." }, { status: 502 });
  }
}
