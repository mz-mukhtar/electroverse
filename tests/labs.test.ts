import { describe, expect, it } from "vitest";
import { TERMINALS } from "../src/core/circuit";
import divider from "../src/labs/divider";
import lab1 from "../src/labs/lab1";
import lab2 from "../src/labs/lab2";
import lab3 from "../src/labs/lab3";
import { CATALOGUE } from "../src/ui/catalogue";

describe.each([divider, lab1, lab2, lab3])("lab $id", (lab) => {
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
          for (const id of [e.measure.part, e.measure.over ?? e.measure.part, e.measure.against ?? e.measure.part,
                            e.adjust?.part ?? e.measure.part, e.adjust?.until.part ?? e.measure.part,
                            ...Object.keys(e.set ?? {})])
            expect(parts.has(id), id).toBe(true);
      }
    }
  });
});

describe("lab menu", () => {
  const entries = CATALOGUE.flatMap((group) => group.entries);

  it("lists every experiment file once, with its status", () => {
    for (const lab of [lab1, lab2, lab3])
      for (const experiment of lab.experiments) {
        const found = entries.filter((e) => e.id === experiment.id);
        expect(found).toHaveLength(1);
        expect(found[0].coming).toBe(experiment.coming);
        expect(found[0].lab).toBe(lab.id);
      }
  });

  it("offers an experiment with a known mismatch only with a note about it", () => {
    for (const lab of [lab1, lab2, lab3])
      for (const experiment of lab.experiments)
        if (experiment.setups.some((s) => s.expected.some((e) => e.mismatch)))
          expect(experiment.coming ?? experiment.note, experiment.id).toBeTruthy();
  });

  it("gives a reason for everything that is coming", () => {
    for (const entry of entries) if (!entry.lab) expect(entry.coming, entry.title).toBeTruthy();
  });
});
