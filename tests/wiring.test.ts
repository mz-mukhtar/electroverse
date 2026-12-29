import { describe, expect, it } from "vitest";
import { check, contacts, everyPosition, isSwitch, solve, TERMINALS, type Device, type Wire } from "../src/labs/wiring/logic";
import { TASKS } from "../src/labs/wiring/tasks";
import wiring from "../src/labs/wiring";

const count = (devices: Device[]) => devices.filter(isSwitch).length;

describe("wiring lab", () => {
  it("exports id, title, experiments and a view", () => {
    expect(wiring.id).toBe("wiring");
    expect(wiring.experiments).toHaveLength(4);
    expect(wiring.View).toBeTypeOf("function");
  });
});

describe.each(TASKS)("$title", (task) => {
  it("only wires terminals that exist", () => {
    for (const { wires } of task.solutions)
      for (const end of wires.flat()) {
        const [id, terminal] = end.split(".");
        const device = task.devices.find((d) => d.id === id)!;
        expect(TERMINALS[device.kind], end).toContain(terminal);
      }
  });

  describe.each(task.solutions)("$name", ({ wires }) => {
    const positions = everyPosition(task.devices);

    it("lights the lamps correctly in every switch position", () => {
      expect(positions).toHaveLength(2 ** count(task.devices));
      // Each flip from the first position changes the lamps, so they follow the parity.
      const first = Object.values(solve(task.devices, wires, positions[0]).lit)[0];
      for (const position of positions) {
        const state = solve(task.devices, wires, position);
        const flipped = Object.values(position).filter(Boolean).length % 2 === 1;
        expect(state.short, JSON.stringify(position)).toBe(false);
        for (const lit of Object.values(state.lit)) expect(lit, JSON.stringify(position)).toBe(first !== flipped);
      }
    });

    it("passes the checker", () => expect(check(task.devices, wires).problems).toEqual([]));
  });

  it("fails the checker with any one wire missing", () => {
    const { wires } = task.solutions[0];
    for (let i = 0; i < wires.length; i++)
      expect(check(task.devices, wires.filter((_, k) => k !== i)).ok, wires[i].join(" ")).toBe(false);
  });

  it("is not correct with no wires", () => expect(check(task.devices, []).ok).toBe(false));
});

describe("lamp rules", () => {
  const devices: Device[] = [
    { id: "S", kind: "supply" }, { id: "A", kind: "lamp" }, { id: "B", kind: "lamp" }, { id: "K", kind: "oneway" },
  ];
  const state = (wires: Wire[], K = false) => solve(devices, wires, { K });

  it("needs live on one side and neutral on the other", () => {
    expect(state([["S.L", "A.p"], ["S.N", "A.q"]]).lit.A).toBe(true);
    expect(state([["S.N", "A.p"], ["S.L", "A.q"]]).lit.A).toBe(true);
    expect(state([["S.L", "A.p"], ["S.L", "A.q"]]).lit.A).toBe(false);
    expect(state([["S.L", "A.p"]]).lit.A).toBe(false);
  });

  it("does not light lamps in series", () => {
    const series = state([["S.L", "A.p"], ["A.q", "B.p"], ["B.q", "S.N"]]);
    expect(series.lit).toEqual({ A: false, B: false });
    expect(series.short).toBe(false);
  });

  it("reports a short only in the positions that make one", () => {
    const wires: Wire[] = [["S.L", "K.a"], ["K.b", "S.N"], ["S.L", "A.p"], ["S.N", "A.q"]];
    expect(state(wires, false).short).toBe(false);
    expect(state(wires, true).short).toBe(true);
    expect(state(wires, true).lit.A).toBe(false);
    expect(check(devices, wires).problems.join()).toContain("Short circuit between live and neutral with K down");
  });

  it("warns when a switched-off lamp stays live", () => {
    // Switch in the neutral wire.
    const wires: Wire[] = [["S.L", "A.p"], ["A.q", "K.a"], ["K.b", "S.N"], ["A.p", "B.p"], ["A.q", "B.q"]];
    const report = check(devices, wires);
    expect(report.ok).toBe(true);
    expect(report.warnings.join()).toContain("still connected to live");
  });

  it("swaps the travellers in an intermediate switch", () => {
    expect(contacts("intermediate", false)).toEqual([["a1", "b1"], ["a2", "b2"]]);
    expect(contacts("intermediate", true)).toEqual([["a1", "b2"], ["a2", "b1"]]);
  });
});
