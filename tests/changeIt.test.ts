// @vitest-environment jsdom
// "Change it in the open lab" on a guided experiment.
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Drawing } from "../src/core/board";
import type { Experiment } from "../src/core/experiment";
import { inOpenLab } from "../src/ui/bench/Bench";
import { ExperimentView } from "../src/ui/LabView";
import { clearScratch, loadScratch, openInLab } from "../src/ui/projects/scratch";
import { circuits } from "../src/ui/setups";
import { button, mount, press, unmount } from "./pageKit";

beforeEach(clearScratch);
afterEach(unmount);

const BUTTON = "Change it in the open lab";
const { setups } = circuits().find(({ lab }) => lab === "lab1")!;
const experiment = { formatVersion: 1, id: "lab1-1", title: "x", objective: "x", setups } as unknown as Experiment;
const drawing = (value: number): Drawing => ({ parts: [{ part: { id: "R9", type: "resistor", value }, x: 0, y: 0, rotate: 0 }], wires: [], analysis: { type: "op" } });

it("every part of every guided circuit is one the open lab has", () => {
  for (const { lab, setups } of circuits()) if (lab !== "components")
    for (const s of setups) expect(s.circuit.parts.filter((p) => !inOpenLab(p)), s.id).toEqual([]);
  expect(inOpenLab({ id: "D1", type: "diode", model: "unknown" } as never)).toBe(false);
});

describe("the button", () => {
  it("opens the experiment's circuit, wired and in its places", async () => {
    await mount(createElement(ExperimentView, { experiment }), null);
    await press(BUTTON);
    expect(window.location.hash).toBe("#/open");
    const { parts, wires, analysis } = loadScratch();
    const { circuit, layout } = setups[0];
    expect(parts.map((p) => p.part)).toEqual(circuit.parts);
    expect([wires, analysis]).toEqual([circuit.wires, circuit.analysis]);
    expect(parts[0]).toMatchObject({ x: layout[parts[0].part.id].x, y: layout[parts[0].part.id].y });
  });

  it("is not there for a component's try-out bench, or a part the open lab lacks", async () => {
    await mount(createElement(ExperimentView, { experiment, build: false }), null);
    expect(button(BUTTON)).toBeUndefined();
    await unmount();
    const odd = { ...setups[0], circuit: { ...setups[0].circuit, parts: [...setups[0].circuit.parts, { id: "D9", type: "diode", model: "unknown" }] } };
    await mount(createElement(ExperimentView, { experiment: { ...experiment, setups: [odd] } as never }), null);
    expect(button(BUTTON)).toBeUndefined();
  });
});

describe("work already on the open board", () => {
  it("is replaced only after asking", () => {
    openInLab(drawing(1));
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    openInLab(drawing(1)); // the same: nothing would be lost
    expect(confirm).not.toHaveBeenCalled();
    window.location.hash = "";
    openInLab(drawing(2));
    expect(confirm).toHaveBeenCalledOnce();
    expect([window.location.hash, loadScratch()]).toEqual(["", drawing(1)]);
    confirm.mockReturnValue(true);
    openInLab(drawing(2));
    expect([window.location.hash, loadScratch()]).toEqual(["#/open", drawing(2)]);
  });

  it("arrives with storage switched off too", () => {
    const off = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("off"); });
    openInLab(drawing(3));
    expect(loadScratch()).toEqual(drawing(3));
    off.mockRestore();
  });
});
