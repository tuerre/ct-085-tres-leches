import { describe, expect, it } from "vitest";
import {
  buildAssistantInput,
  completeReview,
  findDiscoveries,
  inventedNumbers,
  nextResult,
  verifyOutput,
  type AssistantOutput,
} from "@/lib/assistant";
import { resultSentence, summarize, type ValidationSample } from "@/lib/validation";
import { buildDemoInspection, demoRetake } from "@/lib/demo";

const empty: AssistantOutput = { resumen: "", prioridades: [], patrones: [], advertencias: [], repetir: [] };

describe("red de seguridad de la IA", () => {
  const insp = buildDemoInspection();
  const input = buildAssistantInput(insp);

  it("recortar o redondear una medición no cuenta como inventar", () => {
    const real = input.tiles.find((t) => t.id === "C6")!.distFirm;
    const cut = (Math.floor(real * 10) / 10).toFixed(1).replace(".", ",");
    expect(inventedNumbers(`C6 está a ${cut}`, input)).toEqual([]);
    expect(inventedNumbers("C6 está a 55,5", input)).toEqual(["55,5"]);
  });

  it("ninguna loseta distinta queda sin prioridad y se investiga la frontera", () => {
    const { output, removed } = completeReview(verifyOutput(empty, input), input);
    expect(output.prioridades[0].losetas).toEqual(["B4", "B5", "C4", "C5", "C6"]);
    expect(output.repetir[0]).toMatchObject({ loseta: "B3", puntos: "esquinas", porRegla: true });
    expect(removed.some((r) => r.includes("regla fija"))).toBe(true);
  });

  it("el hallazgo escondido sale de lo medido y dice quién lo pidió", () => {
    const ask: AssistantOutput = { ...empty, repetir: [{ loseta: "B3", puntos: "esquinas", motivo: "Mirar bordes." }] };
    const first = { ...insp, assistant: nextResult(insp, input, { output: ask, removed: [], model: "modelo-ia", usedAI: true }) };
    expect(findDiscoveries(first)).toEqual([]);
    const found = findDiscoveries(demoRetake(first, "B3", "esquinas"));
    expect(found).toEqual([{ id: "B3", corners: ["NE", "SE"], byAI: true, motivo: "Mirar bordes." }]);
  });

  it("las cifras del contexto escrito por la persona se pueden citar", () => {
    const withContext = buildAssistantInput({ ...insp, context: "Piso instalado hace 18 meses" });
    expect(withContext.context).toContain("18 meses");
    expect(inventedNumbers("Según indicaste, lleva 18 meses.", withContext)).toEqual([]);
  });
});

describe("cifra real", () => {
  const sample = (truth: "firme" | "hueca", verdict: "similar" | "dudoso" | "distinto") =>
    ({ truth, verdict, verdictFirmOnly: verdict }) as ValidationSample;

  it("la frase solo cuenta lo medido y avisa si la muestra es pequeña", () => {
    const s = summarize([sample("firme", "similar"), sample("hueca", "distinto"), sample("hueca", "similar")]);
    expect(resultSentence(s, "loseta")).toBe(
      "Toc Toc acertó 2 de 3 losetas (1 firme y 2 huecas): 1 hueca no detectada, 0 falsas alarmas y 0 dudosas. Muestra pequeña: es una cifra preliminar.",
    );
  });
});
