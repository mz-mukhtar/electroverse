import { describe, expect, it } from "vitest";
import { TERMINALS } from "../src/core/circuit";
import divider from "../src/labs/divider";
import lab1 from "../src/labs/lab1";
import lab2 from "../src/labs/lab2";

describe.each([divider, lab1, lab2])("lab $id", (lab) => {
  it("exports id, title, experiments and a view", () => {
    expect(lab.id).toBeTruthy();
    expect(lab.title).toBeTruthy();
    expect(lab.experiments.length).toBeGreaterThan(0);
    expect(lab.View).toBeTypeOf("function");
  });

  it("has consistent experiment files", () => {
    for (const experiment of lab.experiments) {
      expect(experiment.formatVersion).toBe(1);
      for (const setup of experiment.setups) {
        const parts = new Map(setup.circuit.parts.map((p) => [p.id, p]));
        for (const wire of setup.circuit.wires)
          for (const { part, terminal } of [wire.from, wire.to])
            expect(TERMINALS[parts.get(part)!.type]).toContain(terminal);
        expect(Object.keys(setup.layout).sort()).toEqual([...parts.keys()].sort());
        expect(setup.steps.length).toBeGreaterThan(0);
        for (const e of setup.expected)
          for (const id of [e.measure.part, e.measure.over ?? e.measure.part, ...Object.keys(e.set ?? {})])
            expect(parts.has(id), id).toBe(true);
      }
    }
  });
});
