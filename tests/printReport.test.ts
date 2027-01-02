// @vitest-environment jsdom
// The report to print: what is in it, and above all which readings are not.
import { act, createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Circuit } from "../src/core/circuit";
import type { Experiment } from "../src/core/experiment";
import { startEdges, startNodes } from "../src/ui/bench/flow";
import { ExperimentView } from "../src/ui/LabView";
import { CircuitFigure } from "../src/ui/print/CircuitFigure";
import { whyNoReadings, type Taken } from "../src/ui/print/PrintReport";
import { circuits } from "../src/ui/setups";
import { button, mount, page, press, settle, unmount } from "./pageKit";

afterEach(unmount);

const { setups } = circuits().find(({ lab }) => lab === "lab1")!;
const setup = setups[0];
const taken = (more: Partial<Taken> = {}): Taken => ({
  nodes: [], edges: [], circuit: setup.circuit, solved: setup.circuit, result: { type: "op", nodes: {}, elements: {} } as never, old: false, ...more });

describe("readings", () => {
  it("are printed only for the circuit that was simulated", () => {
    expect(whyNoReadings(taken())).toBeUndefined();
    const { parts, wires, analysis } = setup.circuit;
    // The same circuit in another order, with a wire drawn from its other end.
    const turned: Circuit = { parts: [...parts].reverse(), wires: [...wires].reverse().map(({ from, to }) => ({ from: to, to: from })), analysis };
    expect(whyNoReadings(taken({ circuit: turned }))).toBeUndefined();
    const other = parts.map((p, i) => (i === 0 && "value" in p ? { ...p, value: 12345 } : p)) as Circuit["parts"];
    for (const changed of [{ parts: other, wires, analysis }, { parts, wires: wires.slice(1), analysis }, { parts, wires, analysis: { type: "tran", stop: 1, step: 0.1 } as Circuit["analysis"] }])
      expect(whyNoReadings(taken({ circuit: changed }))).toContain("has been changed since it was last run");
    // Changed by someone else on a live board, or taken off the screen by a change here.
    expect(whyNoReadings(taken({ old: true }))).toContain("changed since");
    expect(whyNoReadings(taken({ result: undefined }))).toContain("changed since");
    expect(whyNoReadings(taken({ solved: undefined, result: undefined }))).toContain("has not been run");
    expect(whyNoReadings(taken({ failure: "There is no ground." }))).toContain("There is no ground.");
  });
});

describe("the drawing", () => {
  it("has every part and wire of every guided circuit inside its frame", async () => {
    let tried = 0;
    const all = circuits().flatMap(({ setups }) => setups);
    await mount(createElement("div", null, all.map((s) => createElement("div", { key: tried++, id: `d${tried}` },
      createElement(CircuitFigure, { nodes: startNodes(s), edges: startEdges(s) })))));
    all.forEach((s, i) => {
      const svg = page.querySelector(`#d${i + 1} svg`)!;
      const [x, y, w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
      expect(svg.querySelectorAll(".symbol"), s.id).toHaveLength(s.circuit.parts.length);
      const wires = [...svg.querySelectorAll(".wire")];
      expect(wires, s.id).toHaveLength(s.circuit.wires.length);
      for (const wire of wires) {
        const at = wire.getAttribute("d")!.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
        at.forEach((v, k) => expect(k % 2 ? v >= y && v <= y + h : v >= x && v <= x + w, `${s.id} ${v}`).toBe(true));
      }
    });
    expect(tried).toBeGreaterThan(90);
  });
});

describe("the button", () => {
  const experiment = { formatVersion: 1, id: "lab1-1", title: "DC measurements", objective: "x", setups } as unknown as Experiment;
  const print = vi.fn();
  beforeEach(() => {
    print.mockClear();
    vi.stubGlobal("print", print);
  });
  const paper = () => document.querySelector(".paper")!;
  const wait = () => act(async () => new Promise((done) => setTimeout(done, 150)));

  it("prints the board with a line for the name of someone signed out, and goes away again", async () => {
    await mount(createElement(ExperimentView, { experiment }), null);
    await press("Show circuit");
    const notes = page.querySelector<HTMLTextAreaElement>(".notes textarea")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(notes, "It was\nwarm.");
      notes.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await press("Print or save as PDF");
    await wait();
    expect(print).toHaveBeenCalledOnce();
    expect(document.body.classList.contains("printing")).toBe(true);
    const text = paper().textContent!;
    for (const words of ["DC measurements", setup.title, "Date:", "has not been run", "It was\nwarm."]) expect(text).toContain(words);
    expect(paper().querySelector(".blank")).not.toBeNull();
    expect(paper().querySelectorAll("tbody tr")).toHaveLength(setup.circuit.parts.length);
    expect(paper().querySelectorAll("button, select, input, textarea, nav")).toHaveLength(0);
    await act(async () => void window.dispatchEvent(new Event("pointerdown")));
    expect(paper()).toBeNull();
    expect(document.body.classList.contains("printing")).toBe(false);
  });

  it("names whoever is signed in", async () => {
    await mount(createElement(ExperimentView, { experiment }));
    expect(button("Print or save as PDF"), "nothing to print on an empty board").toBeUndefined();
    await press("Show circuit");
    await press("Print or save as PDF");
    expect(paper().textContent).toContain("Name: Abebe");
    expect(paper().querySelector(".blank")).toBeNull();
    await settle();
  });

  it("is not on a component's try-out bench", async () => {
    await mount(createElement(ExperimentView, { experiment, build: false }), null);
    expect(button("Print or save as PDF")).toBeUndefined();
  });
});
