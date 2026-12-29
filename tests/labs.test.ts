import { describe, expect, it } from "vitest";
import { TERMINALS, type Terminal } from "../src/core/circuit";
import divider from "../src/labs/divider";

describe.each([divider])("lab $id", (lab) => {
  it("exports id, title, experiments and a view", () => {
    expect(lab.id).toBeTruthy();
    expect(lab.title).toBeTruthy();
    expect(lab.experiments.length).toBeGreaterThan(0);
    expect(lab.View).toBeTypeOf("function");
  });

  it("only refers to terminals that exist", () => {
    for (const { circuit, probes, formatVersion } of lab.experiments) {
      expect(formatVersion).toBe(1);
      const used: Terminal[] = [
        ...circuit.wires.flatMap((w) => [w.from, w.to]),
        ...probes.map((p) => p.at),
      ];
      for (const { part, terminal } of used) {
        const found = circuit.parts.find((p) => p.id === part);
        expect(found, part).toBeDefined();
        expect(TERMINALS[found!.type]).toContain(terminal);
      }
    }
  });
});
