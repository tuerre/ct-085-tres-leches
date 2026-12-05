import { describe, expect, it } from "vitest";
import { buildDemoInspection } from "@/lib/demo";

describe("modo demo", () => {
  it("genera el mapa con el pipeline real y lo rotula como datos de prueba", () => {
    const insp = buildDemoInspection();
    expect(insp.isDemo).toBe(true);
    const byId = Object.fromEntries(insp.tiles.map((t) => [t.id, t]));
    expect(byId.E1.excluded).toBe(true);
    expect(byId.E1.result).toBeUndefined();
    for (const id of ["B4", "B5", "C4", "C5", "C6"]) expect(byId[id].result?.verdict).toBe("distinto");
    for (const id of ["A1", "A2", "E3", "D6"]) expect(byId[id].result?.verdict).toBe("similar");
    expect(byId.D2.result?.verdict).not.toBe("similar");
    expect(insp.tiles.filter((t) => !t.excluded).every((t) => t.result?.source === "demo")).toBe(true);
  });
});
