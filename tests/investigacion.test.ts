import { describe, expect, it } from "vitest";
import { buildDemoInspection, demoRetake } from "@/lib/demo";
import {
  buildAssistantInput,
  inputKey,
  nextResult,
  pendingRequests,
  reviewByRules,
  RULES_MODEL,
  verifyOutput,
  type AssistantOutput,
} from "@/lib/assistant";
import type { Inspection } from "@/lib/types";

const base = buildDemoInspection();
const input = buildAssistantInput(base);
const empty: AssistantOutput = { resumen: "", prioridades: [], patrones: [], advertencias: [], repetir: [] };
const review = (insp: Inspection): Inspection => {
  const i = buildAssistantInput(insp);
  const checked = verifyOutput(reviewByRules(i), i);
  return { ...insp, assistant: nextResult(insp, i, { ...checked, model: RULES_MODEL, usedAI: false }) };
};

describe("la verificación frena lo inventado", () => {
  it("quita cifras que no salen de las mediciones", () => {
    const { output, removed } = verifyOutput({ ...empty, resumen: "C4 está a 99,9 desviaciones." }, input);
    expect(output.resumen).toBe("");
    expect(removed.join()).toContain("99,9");
  });

  it("acepta las cifras reales, redondeadas como se escriben", () => {
    const c4 = input.tiles.find((t) => t.id === "C4")!;
    const text = `C4 tiene una distancia de ${c4.distFirm.toFixed(1)} y cercanía a la hueca de ${Math.round(c4.ratio! * 100)} %.`;
    expect(verifyOutput({ ...empty, resumen: text }, input).output.resumen).toBe(text);
  });

  it("no deja afirmar el estado del pegado, mandar a romper ni priorizar una loseta similar", () => {
    const { output } = verifyOutput(
      {
        ...empty,
        resumen: "A1 está despegada.",
        prioridades: [
          { losetas: ["C4"], motivo: "C4 suena distinta.", accion: "Cambiarla ya." },
          { losetas: ["A1"], motivo: "A1 suena rara.", accion: "Revisar juntas." },
        ],
      },
      input,
    );
    expect(output.resumen).toBe("");
    expect(output.prioridades).toEqual([]);
  });

  it("la revisión sin IA pasa su propia verificación", () => {
    const rules = reviewByRules(input);
    const checked = verifyOutput(rules, input);
    expect(checked.removed).toEqual([]);
    expect(checked.output.resumen).not.toBe("");
    expect(checked.output.repetir.length).toBeGreaterThan(0);
  });
});

describe("investigación por vueltas", () => {
  it("pide golpes, descubre la falla parcial y cuenta qué cambió", () => {
    expect(input.frontier[0]).toBe("B3");
    expect(reviewByRules(input).repetir.map((q) => q.loseta)).toContain("B3");
    expect(base.tiles.find((t) => t.id === "B3")!.result!.verdict).toBe("similar");
    let insp = review(base);
    expect(inputKey(buildAssistantInput(insp))).toBe(insp.assistant!.inputKey);
    expect(pendingRequests(insp).length).toBeGreaterThan(0);

    insp = demoRetake({ ...insp, assistant: { ...insp.assistant!, createdAt: "2000-01-01T00:00:00.000Z" } }, "B3", "esquinas");
    const corners = insp.tiles.find((t) => t.id === "B3")!.corners!;
    expect(corners.points.find((p) => p.pos === "NE")!.verdict).toBe("distinto");
    expect(corners.points.find((p) => p.pos === "NO")!.verdict).toBe("similar");
    expect(insp.tiles.find((t) => t.id === "B3")!.result!.verdict).toBe("similar"); // el centro no se pisa

    const next = buildAssistantInput(insp);
    expect(next.changes.join()).toContain("B3, esquinas");
    expect(next.clusters.flat()).toContain("B3");
    insp = review(insp);
    expect(insp.assistant!.rounds).toHaveLength(2);
    expect(insp.assistant!.output.patrones.join()).toContain("B3");
  });
});
