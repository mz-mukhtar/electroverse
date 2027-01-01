// @vitest-environment jsdom
// The reports of the labs that are not circuit benches: what is in each, and
// above all that nothing is printed for settings or wiring since changed.
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import comms from "../src/labs/comms";
import { LogicReport } from "../src/labs/digital/LogicReport";
import { V2 } from "../src/labs/digital/circuits";
import machines from "../src/labs/machines";
import { MODEL_NOTE } from "../src/labs/machines/ratings";
import wiring from "../src/labs/wiring";
import { TASKS } from "../src/labs/wiring/tasks";
import { button, mount, page, press, unmount } from "./pageKit";

const print = vi.fn();
beforeEach(() => {
  print.mockClear();
  vi.stubGlobal("print", print);
  vi.stubGlobal("confirm", () => true);
});
afterEach(unmount);

const paper = () => document.querySelector(".paper")!;
const wait = (ms = 200) => act(async () => new Promise((done) => setTimeout(done, ms)));
async function printed() {
  await press("Print or save as PDF");
  await wait();
  const text = paper().textContent!;
  // The next touch puts the page away again.
  await act(async () => void window.dispatchEvent(new Event("pointerdown")));
  return text;
}
async function type(label: string, value: string) {
  const box = page.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)
    ?? [...page.querySelectorAll("label")].find((l) => l.textContent!.trim().startsWith(label))!.querySelector("input")!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(box, value);
    box.dispatchEvent(new Event("input", { bubbles: true }));
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
}
const choose = async (label: string, value: string) => {
  const box = page.querySelector<HTMLSelectElement>(`select[aria-label="${label}"]`)!;
  await act(async () => {
    box.value = value;
    box.dispatchEvent(new Event("change", { bubbles: true }));
  });
};

describe("a machines report", () => {
  const view = () => createElement(machines.View, { selected: "machines-1", tab: "experiment" });

  it("has the nameplate, the diagram, the readings, graphs, results, the model line, name and date", async () => {
    await mount(view());
    await choose("Test", "load");
    await press("Switch on");
    await type("Variac (high-voltage supply)", "220");
    await type("Load, as the secondary current it draws at rated voltage", "9.09");
    await press("Record reading");
    const answer = page.querySelector<HTMLInputElement>("#answer-eff")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(answer, "94.6");
      answer.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await act(async () => void answer.form!.requestSubmit());
    const text = await printed();
    expect(print).toHaveBeenCalledOnce();
    for (const words of ["Single-phase transformer tests", "Name: Abebe", "Date:", MODEL_NOTE, "Nameplate (assumed typical values)",
      "1 kVA", "Load test", "Load: Resistive, unity power factor", "105.84", "Correct", "(reading 1)"]) expect(text).toContain(words);
  });

  it("drops readings and marks when the connection changes", async () => {
    await mount(view());
    await choose("Test", "load");
    await press("Switch on");
    await type("Variac (high-voltage supply)", "220");
    await type("Load, as the secondary current it draws at rated voltage", "9.09");
    await press("Record reading");
    await press("Switch off");
    await choose("Load", "lag");
    const text = await printed();
    expect(text).toContain("Load: Resistive-inductive, 0.7 lagging");
    expect(text).toContain("No readings are recorded for this test.");
    expect(text).not.toContain("105.84");
    expect(text).not.toContain("Correct");
  });

  it("is there for every experiment, signed out too", async () => {
    for (const { id, title } of machines.experiments) {
      // Unmounting takes the stand-in for the print dialogue away with it.
      vi.stubGlobal("print", print);
      await mount(createElement(machines.View, { selected: id, tab: "experiment" }), null);
      const text = await printed();
      for (const words of [title, MODEL_NOTE, "Name:", "Date:", "Nameplate (assumed typical values)"]) expect(text).toContain(words);
      await unmount();
    }
  });
});

describe("a wiring report", () => {
  it("has the task, the board and the check, and no result once the wiring has changed", async () => {
    const task = TASKS[0];
    await mount(createElement(wiring.View, { selected: task.id, tab: "experiment" }));
    await press("Show correct wiring");
    await press("Check my wiring");
    await press("Print or save as PDF");
    await wait();
    const svg = paper().querySelector(".wiring-figure")!;
    expect(svg.querySelectorAll(".wire")).toHaveLength(task.solutions[0].wires.length);
    for (const words of [task.title, task.objective, "Name: Abebe", "Correct: every switch turns the lamps on and off."]) expect(paper().textContent).toContain(words);
    await act(async () => void window.dispatchEvent(new Event("pointerdown")));
    await press("Clear wires");
    const after = await printed();
    expect(after).toContain("has not been checked since it was last changed");
    expect(after).not.toContain("Correct:");
    expect(after).toContain("0 wires");
  });
});

describe("a communications report", () => {
  it("has the settings and plots, and no plots once a setting has changed", async () => {
    await mount(createElement(comms.View, { tab: "experiment" }));
    expect(await printed()).toContain("has not been run");
    await type("Bits per point", "2000");
    await press("Run");
    await wait();
    await press("Print or save as PDF");
    await wait();
    expect(paper().querySelectorAll(".comms-plot svg")).toHaveLength(2);
    for (const words of ["BPSK bit error rate", "Bits per point", "2000", "Simulated BER", "Name: Abebe"]) expect(paper().textContent).toContain(words);
    await act(async () => void window.dispatchEvent(new Event("pointerdown")));
    await type("Random seed", "9");
    await press("Print or save as PDF");
    await wait();
    expect(paper().querySelectorAll("svg")).toHaveLength(0);
    expect(paper().textContent).toContain("changed since the last run");
    expect(paper().textContent).not.toContain("Simulated BER");
    expect(button("Run")).toBeTruthy();
  });
});

describe("a logic report", () => {
  it("has the drawing and the switches and outputs as they are", async () => {
    const snapshot = { drawing: '<div class="joint-paper"><svg></svg></div>', inputs: { S: "0", R: "1" }, outputs: { Q: "1", nQ: "0" } };
    const setup = V2.find((s) => s.id === "latch")!;
    await mount(createElement(LogicReport, { setup, snapshot, date: new Date() }));
    expect(page.querySelector(".logic-picture svg")).not.toBeNull();
    const rows = [...page.querySelectorAll("tbody tr")].map((r) => [...r.children].map((c) => c.textContent).join(" "));
    expect(rows).toEqual(["Input switch S 0", "Input switch R 1", "Output Q 1", "Output not Q 0"]);
  });
});
