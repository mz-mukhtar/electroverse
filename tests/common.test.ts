// The common errors of a class: a student's own circuit against a reference, with the existing checks.
import { describe, expect, it } from "vitest";
import type { Drawing, PlacedPart } from "../src/core/board";
import { checkCircuit } from "../src/core/check";
import { circuitOf } from "../src/core/board";
import type { Part, Wire } from "../src/core/circuit";
import { commonErrors, errorsIn, inTermsOf } from "../src/core/common";
import { ERRORS } from "../src/core/errors";
import { circuits } from "../src/ui/setups";

const wire = (a: string, b: string): Wire => {
  const end = (pin: string) => ({ part: pin.split(".")[0], terminal: pin.split(".")[1] });
  return { from: end(a), to: end(b) } as Wire;
};
const placed = (part: Part): PlacedPart => ({ part, x: 0, y: 0, rotate: 0 });
const R = (id: string, value = 1000) => placed({ id, type: "resistor", value });
const drawing = (parts: PlacedPart[], wires: Wire[], analysis: Drawing["analysis"] = { type: "op" }): Drawing => ({ parts, wires, analysis });

const REFERENCE = drawing(
  [placed({ id: "V1", type: "vsource", value: 5 }), R("R1"), R("R2", 2000), placed({ id: "GND1", type: "ground" })],
  [wire("V1.+", "R1.a"), wire("R1.b", "R2.a"), wire("R2.b", "V1.-"), wire("V1.-", "GND1.gnd")]);
/** The same circuit as a student might have drawn it: other names, a meter more and two grounds. */
const OWN = drawing(
  [placed({ id: "VS", type: "vsource", value: 5 }), R("R1", 2000), R("R7"), placed({ id: "VM1", type: "voltmeter" }),
    placed({ id: "GND1", type: "ground" }), placed({ id: "GND2", type: "ground" })],
  [wire("VS.+", "R7.a"), wire("R7.b", "VM1.+"), wire("VM1.+", "R1.a"), wire("R1.b", "GND2.gnd"), wire("VM1.-", "GND2.gnd"), wire("VS.-", "GND1.gnd")]);

describe("one circuit", () => {
  it("is right whatever its parts are called, with meters and grounds of the student's own", () => {
    expect(errorsIn(REFERENCE, REFERENCE)).toEqual([]);
    expect(errorsIn(OWN, REFERENCE)).toEqual([]);
  });

  it("names the errors of both checks, each once", () => {
    const wires = OWN.wires;
    expect(errorsIn({ ...OWN, wires: wires.filter((_, i) => i !== 3) }, REFERENCE)).toContain("unconnected");
    expect(errorsIn({ ...OWN, wires: [...wires, wire("VS.+", "VS.-")] }, REFERENCE)).toContain("shorted-source");
    expect(errorsIn({ ...OWN, parts: OWN.parts.filter((p) => p.part.type !== "ground"), wires: wires.slice(0, 3) }, REFERENCE).filter((c) => c === "no-ground")).toHaveLength(1);
    // The resistors in parallel instead of in series: nothing is wrong with that, but it is not the reference.
    const parallel = drawing(REFERENCE.parts, [wire("V1.+", "R1.a"), wire("V1.+", "R2.a"), wire("R1.b", "V1.-"), wire("R2.b", "V1.-"), wire("V1.-", "GND1.gnd")]);
    expect(errorsIn(parallel)).toEqual([]);
    expect(errorsIn(parallel, REFERENCE).length).toBeGreaterThan(0);
    // Another value is another part.
    expect(errorsIn({ ...REFERENCE, parts: REFERENCE.parts.map((p) => (p.part.id === "R1" ? R("R1", 3) : p)) }, REFERENCE)).toContain("part-missing");
    expect(errorsIn(drawing([], []), REFERENCE)).toEqual(["nothing-to-simulate"]);
  });

  it("keeps the source that a sweep drives apart from its twin", () => {
    const twins = (sweep: string): Drawing => drawing(
      [...["V1", "V2"].map((id) => placed({ id, type: "sine", value: 1, frequency: 50 } as Part)), R("R1"), R("R2", 2000), placed({ id: "GND1", type: "ground" })],
      [wire("V1.+", "R1.a"), wire("R1.b", "GND1.gnd"), wire("V1.-", "GND1.gnd"), wire("V2.+", "R2.a"), wire("R2.b", "GND1.gnd"), wire("V2.-", "GND1.gnd")],
      { type: "ac", source: sweep, start: 1, stop: 10, points: 5 } as Drawing["analysis"]);
    const swapped = { ...twins("V2"), wires: twins("V2").wires.map((w) => JSON.parse(JSON.stringify(w).replace(/V[12]/g, (v) => (v === "V1" ? "V2" : "V1"))) as Wire) };
    expect(errorsIn(swapped, twins("V1"))).toEqual([]);
    expect(errorsIn(twins("V2"), twins("V1"))).toEqual(["sweep-wrong-source"]);
  });
});

it("finds every guided circuit right against itself, renamed and with a meter across the first part", () => {
  let tried = 0;
  for (const { lab, setups } of circuits()) for (const { circuit } of setups) {
    if (lab === "components" || circuit.parts.filter((p) => p.type === "ground").length !== 1) continue;
    const name = (id: string) => `x${id}`;
    const first = circuit.parts[0];
    const [a, b] = [circuit.wires[0].from, circuit.wires.at(-1)!.to];
    const own: Drawing = {
      parts: [...circuit.parts.map((p) => placed({ ...p, id: name(p.id) })).reverse(), placed({ id: "EXTRA", type: "voltmeter" })],
      wires: [...circuit.wires.map(({ from, to }) => ({ from: { ...from, part: name(from.part) }, to: { ...to, part: name(to.part) } })),
        { from: { part: "EXTRA", terminal: "+" }, to: { ...a, part: name(a.part) } }, { from: { part: "EXTRA", terminal: "-" }, to: { ...b, part: name(b.part) } }],
      analysis: circuit.analysis.type === "ac" ? { ...circuit.analysis, source: name(circuit.analysis.source) } : circuit.analysis,
    };
    const reference: Drawing = { parts: circuit.parts.map(placed), wires: circuit.wires, analysis: circuit.analysis };
    const { board, links } = inTermsOf(reference, own);
    expect(checkCircuit(circuitOf(reference), board, links).problems, `${lab} ${first.id}`).toEqual([]);
    tried++;
  }
  expect(tried).toBeGreaterThan(80);
});

it("counts circuits, not faults, and only by codes that have a help page", async () => {
  const loose = { ...OWN, wires: OWN.wires.slice(1) };
  const { counts, clean } = await commonErrors([OWN, loose, loose, drawing([R("R1"), R("R2")], [])], REFERENCE);
  expect(clean).toBe(1);
  expect(counts[0]).toEqual(["unconnected", 3]);
  for (const [code] of counts) expect(ERRORS.some((e) => e.code === code), code).toBe(true);
});
