/**
 * POST /api/asistente: recibe los números medidos de una inspección (nunca
 * audio), pide a Gemini un resumen priorizado y lo VERIFICA antes de
 * devolverlo. GET indica si el asistente está configurado.
 */
import { AssistantInputSchema, AssistantOutputSchema, inputKey, verifyOutput, type AssistantResult } from "@/lib/assistant";
import { askGemini, GEMINI_MODEL, GeminiError } from "./gemini";

export async function GET() {
  return Response.json({ enabled: !!process.env.GEMINI_TOKEN, model: GEMINI_MODEL });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Solicitud inválida." }, { status: 400 });
  }
  const input = AssistantInputSchema.safeParse(body);
  if (!input.success) return Response.json({ error: "Datos de inspección inválidos." }, { status: 400 });
  if (input.data.measured === 0) return Response.json({ error: "Mide al menos una loseta antes de pedir el análisis." }, { status: 400 });

  try {
    const raw = await askGemini(input.data);
    const parsed = AssistantOutputSchema.safeParse(raw);
    if (!parsed.success) return Response.json({ error: "El asistente devolvió un formato inesperado." }, { status: 502 });
    const { output, removed } = verifyOutput(parsed.data, input.data);
    const result: AssistantResult = {
      output,
      removed,
      model: GEMINI_MODEL,
      createdAt: new Date().toISOString(),
      inputKey: inputKey(input.data),
    };
    return Response.json(result);
  } catch (err) {
    if (err instanceof GeminiError) return Response.json({ error: err.message }, { status: err.status });
    console.error("Error del asistente", err);
    return Response.json({ error: "No se pudo contactar al asistente." }, { status: 502 });
  }
}
