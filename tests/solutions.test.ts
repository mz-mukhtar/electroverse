import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Expected } from "../src/core/experiment";
import { differs, measure } from "../src/core/measure";
import { available, CATALOGUE } from "../src/ui/catalogue";
import { circuits } from "../src/ui/setups";
import { COMPARED, SOLUTIONS } from "../src/ui/solution/content";
import Solution from "../src/ui/solution/Solution";
import { solve } from "../src/labs/wiring/logic";
import { TASKS } from "../src/labs/wiring/tasks";

const ids = CATALOGUE.flatMap((g) => available(g).map((e) => e.id));
const withAnswers = new Set(circuits().filter((e) => e.setups.some((s) => s.expected.length)).map((e) => e.id));

describe("solutions", () => {
  it("has a draft for every experiment that can be opened", () => {
    expect(Object.keys(SOLUTIONS).sort()).toEqual([...ids].sort());
    for (const content of Object.values(SOLUTIONS)) expect(content.reviewed).toBe(false);
  });

  it.each(ids.map((id) => [id]))("%s gives what is given, the method, the steps and the answers", (id) => {
    const headings = SOLUTIONS[id].sections.map((s) => s.heading);
    expect(headings).toEqual(expect.arrayContaining(["Given", "Method", "Steps"]));
    // Circuits get a live table; the rest write their answers out.
    expect(headings).toContain(withAnswers.has(id) ? COMPARED : "Answers");
    for (const section of SOLUTIONS[id].sections) expect(section.body.length, section.heading).toBeGreaterThan(0);
  });

  it("opens closed, with nothing of the answer on the page", () => {
    const html = renderToStaticMarkup(createElement(Solution, { experiment: "lab1-3" }));
    expect(html).toContain("Try it yourself first");
    expect(html).toContain("Show the solution</button>");
    for (const text of ["23.72", "Draft", "Steps"]) expect(html).not.toContain(text);
  });
});

describe("comparing with the simulator", () => {
  const row = (value: number, more: Partial<Expected> = {}): Expected =>
    ({ label: "x", value, measure: { part: "R1", quantity: "voltage" }, ...more });

  it("marks more than 5 %, degrees or decibels", () => {
    expect(differs(row(100), 104.9)).toBe(false);
    expect(differs(row(100), 106)).toBe(true);
    expect(differs(row(-2), -2.05)).toBe(false);
    expect(differs(row(0, { tolerance: 0.0005 }), 0.0001)).toBe(false);
    expect(differs(row(0, { tolerance: 0.0005 }), 0.01)).toBe(true);
    expect(differs(row(359, { unit: "°" }), 2)).toBe(false);
    const db = { measure: { part: "R1", quantity: "voltage", stat: "db" } } as const;
    expect(differs(row(35, db), 35.3)).toBe(false);
    expect(differs(row(35, db), 36)).toBe(true);
  });

  it("reads a value out of a result without making one up", () => {
    const circuit = { parts: [{ id: "R1", type: "resistor" as const, value: 1 }], wires: [], analysis: { type: "tran" as const, stop: 2, step: 1 } };
    const result = { type: "tran" as const, x: [0, 1, 2], nodes: { n1: [0, 2, 4], "0": [0, 0, 0] }, pins: { "R1.a": "n1", "R1.b": "0" }, currents: {} };
    const read = (stat: string, at?: number) => measure(circuit, result, { part: "R1", quantity: "voltage", stat, at });
    expect(read("at", 1.5)).toBe(3);
    expect(read("mean")).toBe(2);
    expect(read("pp")).toBe(4);
  });
});

it("has the lamp tables of the wiring solutions right", () => {
  for (const task of TASKS) {
    const wires = task.solutions[0].wires;
    const switches = task.devices.filter((d) => d.kind === "oneway" || d.kind === "twoway" || d.kind === "intermediate");
    for (let n = 0; n < 1 << switches.length; n++) {
      const positions = Object.fromEntries(switches.map((s, i) => [s.id, Boolean((n >> i) & 1)]));
      const down = Object.values(positions).filter(Boolean).length;
      // One switch: closed lights it. Otherwise an even number down does.
      const on = task.id === "wiring-10" ? down === 1 : down % 2 === 0;
      for (const lit of Object.values(solve(task.devices, wires, positions).lit)) expect(lit, `${task.id} ${n}`).toBe(on);
    }
  }
});
