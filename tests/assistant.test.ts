import { describe, expect, it } from "vitest";
import { buildDemoInspection } from "@/lib/demo";
import { buildAssistantInput, findClusters, inputKey, verifyOutput, type AssistantOutput } from "@/lib/assistant";

describe("asistente IA: datos enviados y verificación", () => {
  const insp = buildDemoInspection();
  const input = buildAssistantInput(insp);

  it("envía solo números (sin audio) y calcula las zonas contiguas en código", () => {
    const json = JSON.stringify(input);
    expect(json).not.toContain("b64");
    expect(input.measured).toBe(28);
    expect(input.excluded.sort()).toEqual(["A6", "E1"]);
    expect(findClusters(insp)).toEqual([["B4", "B5", "C4", "C5", "C6"]]);
  });

  it("quita losetas inexistentes y frases que dicen «seguro»", () => {
    const out: AssistantOutput = {
      resumen: "La zona B4–C6 suena distinta a la referencia.",
      prioridades: [
        { losetas: ["C4", "Z9"], motivo: "C4 suena distinta.", accion: "Golpear con mazo de goma." },
        { losetas: ["A1"], motivo: "A1 está segura.", accion: "Nada." },
        { losetas: ["Q7"], motivo: "Inventada.", accion: "—" },
      ],
      patrones: ["Las losetas B4, B5, C4, C5 y C6 forman un grupo.", "La loseta K11 suena rara.", "El resto es seguro."],
      advertencias: ["Son datos de prueba."],
      repetir: [],
    };
    const { output, removed } = verifyOutput(out, input);
    expect(output.prioridades).toHaveLength(1);
    expect(output.prioridades[0].losetas).toEqual(["C4"]);
    expect(output.patrones).toHaveLength(1);
    expect(output.resumen).toContain("B4");
    expect(removed.some((r) => r.includes("seguro"))).toBe(true);
    expect(removed.some((r) => r.includes("similar"))).toBe(true);
    expect(removed.some((r) => r.includes("K11"))).toBe(true);
  });

  it("la huella cambia cuando cambia una decisión", () => {
    const changed = { ...insp, tiles: insp.tiles.map((t) => (t.id === "C4" ? { ...t, decision: "confirmada" as const } : t)) };
    expect(inputKey(buildAssistantInput(changed))).not.toBe(inputKey(input));
  });
});
