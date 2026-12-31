// The open lab's fixed checks, and the detail of the guided ones.
import { describe, expect, it } from "vitest";
import type { Link } from "../src/core/bench";
import { checkCircuit, type Placed } from "../src/core/check";
import { TERMINALS, type Analysis, type Circuit, type Part } from "../src/core/circuit";
import { ERRORS, errorOf } from "../src/core/errors";
import { findFaults } from "../src/core/faults";
import { circuits } from "../src/ui/setups";

const linksOf = (c: Circuit): Link[] =>
  c.wires.map((w) => ({ source: w.from.part, sourceHandle: w.from.terminal, target: w.to.part, targetHandle: w.to.terminal }));
const wire = (from: string, to: string): Link => {
  const [[source, sourceHandle], [target, targetHandle]] = [from.split("."), to.split(".")];
  return { source, sourceHandle, target, targetHandle };
};

const V1: Part = { id: "V1", type: "vsource", value: 5 };
const R1: Part = { id: "R1", type: "resistor", value: 1000 };
const R2: Part = { id: "R2", type: "resistor", value: 1000 };
const GND: Part = { id: "GND1", type: "ground" };
const VM: Part = { id: "VM1", type: "voltmeter" };
const AM: Part = { id: "A1", type: "ammeter" };
const OP: Part = { id: "U1", type: "opamp", model: "LM741" };

const divider = [wire("V1.+", "R1.a"), wire("R1.b", "R2.a"), wire("R2.b", "V1.-"), wire("V1.-", "GND1.gnd")];
const codes = (parts: Part[], links: Link[], analysis: Analysis = { type: "op" }) => findFaults(parts, links, analysis).map((f) => f.code);
const found = (parts: Part[], links: Link[], analysis: Analysis = { type: "op" }) => findFaults(parts, links, analysis);
const AC: Analysis = { type: "ac", source: "V1", start: 10, stop: 1000, points: 11 };

/** A follower with both supplies, and a meter on its output with nothing else there. */
const FOLLOWER: Part[] = [V1, { id: "V2", type: "vsource", value: 12 }, { id: "V3", type: "vsource", value: 12 }, OP, VM, GND];
const FOLLOWING = [
  wire("V1.+", "U1.+"), wire("U1.out", "U1.-"), wire("V2.+", "U1.vcc"), wire("V3.-", "U1.vee"),
  wire("V2.-", "GND1.gnd"), wire("V3.+", "GND1.gnd"), wire("V1.-", "GND1.gnd"), wire("VM1.+", "U1.out"), wire("VM1.-", "GND1.gnd"),
];

describe("a correct board triggers nothing", () => {
  it.each([
    ["a divider", [V1, R1, R2, GND], divider],
    ["with a voltmeter across a part", [V1, R1, R2, GND, VM], [...divider, wire("VM1.+", "R1.b"), wire("VM1.-", "V1.-")]],
    ["with a voltmeter across the source", [V1, R1, GND, VM],
      [wire("V1.+", "R1.a"), wire("R1.b", "V1.-"), wire("V1.-", "GND1.gnd"), wire("VM1.+", "V1.+"), wire("VM1.-", "V1.-")]],
    ["a source and a voltmeter alone", [V1, VM, GND], [wire("VM1.+", "V1.+"), wire("VM1.-", "V1.-"), wire("V1.-", "GND1.gnd")]],
    ["with an ammeter in series", [V1, R1, AM, GND],
      [wire("V1.+", "A1.+"), wire("A1.-", "R1.a"), wire("R1.b", "V1.-"), wire("V1.-", "GND1.gnd")]],
    ["an op-amp with its supplies", FOLLOWER, FOLLOWING],
  ] as [string, Part[], Link[]][])("%s", (_, parts, links) => expect(found(parts, links)).toEqual([]));

  it("an empty board", () => expect(found([], [])).toEqual([]));

  // Every circuit of every experiment is correct by definition.
  const SETUPS = circuits().flatMap(({ setups }) => setups.map((s) => [s.id, s] as const));
  it.each(SETUPS)("the circuit of %s", (_, { circuit }) => {
    expect(found(circuit.parts, linksOf(circuit), circuit.analysis)).toEqual([]);
  });
});

describe("each check", () => {
  const says = (parts: Part[], links: Link[], code: string, at: string[], analysis?: Analysis) => {
    const faults = found(parts, links, analysis);
    expect(faults.map((f) => f.code), JSON.stringify(faults)).toEqual([code]);
    expect(faults[0].parts).toEqual(at);
    // A hint only: it does not say which terminal to join to which.
    expect(faults[0].text).not.toMatch(/join .* to /i);
    expect(faults[0].fix).toBeUndefined();
  };

  it("no ground", () => says([V1, R1, R2], divider.slice(0, 3), "no-ground", []));

  it("a terminal with no wire", () => {
    says([V1, R1, R2, GND], [wire("V1.+", "R1.a"), wire("R1.b", "V1.-"), wire("R2.a", "V1.+"), wire("V1.-", "GND1.gnd")],
      "unconnected", ["R2"]);
    expect(codes([V1, R1, R2, GND], divider.slice(0, 3))).toEqual(["unconnected"]); // the ground itself
  });

  it("leaves alone the pins that may stay open", () => {
    for (const [type, model, open] of [["timer555", "NE555", ["ctrl"]], ["oneshot", "SN74121", ["qn", "q", "rint"]]] as const) {
      const chip = { id: "U1", type, model } as Part;
      const tied = TERMINALS[type].filter((t) => !(open as readonly string[]).includes(t)).map((t) => wire(`U1.${t}`, "GND1.gnd"));
      expect(codes([chip, GND], tied)).toEqual([]);
      expect(codes([chip, GND], tied.slice(1))).toEqual(["unconnected"]);
    }
  });

  it("a shorted source, by a wire or an inductor", () => {
    says([V1, R1, R2, GND], [...divider, wire("V1.+", "V1.-")], "shorted-source", ["V1"]);
    const L1: Part = { id: "L1", type: "inductor", value: 1e-3 };
    says([V1, L1, GND], [wire("V1.+", "L1.a"), wire("L1.b", "V1.-"), wire("V1.-", "GND1.gnd")], "shorted-source", ["V1"]);
    const V2: Part = { id: "V2", type: "vsource", value: 9 };
    says([V1, V2, GND], [wire("V1.+", "V2.+"), wire("V1.-", "V2.-"), wire("V1.-", "GND1.gnd")], "shorted-source", ["V2"]);
  });

  it("an ammeter across a part, a source or a wire", () => {
    says([V1, R1, R2, GND, AM], [...divider, wire("A1.+", "R2.a"), wire("A1.-", "R2.b")], "ammeter-parallel", ["A1", "R2"]);
    says([V1, R1, R2, GND, AM], [...divider, wire("A1.+", "V1.+"), wire("A1.-", "V1.-")], "ammeter-parallel", ["A1", "V1"]);
    says([V1, R1, R2, GND, AM], [...divider, wire("A1.+", "R1.a"), wire("A1.-", "V1.+")], "ammeter-parallel", ["A1"]);
  });

  it("a voltmeter in series", () => {
    says([V1, R1, GND, VM], [wire("V1.+", "VM1.+"), wire("VM1.-", "R1.a"), wire("R1.b", "V1.-"), wire("V1.-", "GND1.gnd")],
      "voltmeter-series", ["VM1"]);
  });

  it("a voltmeter in the return path of a single loop", () => {
    says([V1, R1, GND, VM], [wire("V1.+", "R1.a"), wire("R1.b", "VM1.+"), wire("VM1.-", "V1.-"), wire("V1.-", "GND1.gnd")],
      "voltmeter-series", ["VM1"]);
  });

  it("but not one that measures an open output against ground", () => {
    const R3: Part = { id: "R3", type: "resistor", value: 1000 };
    expect(codes([V1, R1, R2, R3, GND, VM], [...divider, wire("R3.a", "R1.b"), wire("VM1.+", "R3.b"), wire("VM1.-", "V1.-")]))
      .toEqual([]);
  });

  it("an op-amp missing a supply", () => {
    const without = FOLLOWER.filter((p) => p.id !== "V3");
    const links = FOLLOWING.filter((l) => l.source !== "V3");
    says(without, links, "opamp-supply", ["U1"]);
  });

  it("a sweep with no source", () => {
    says([R1, GND], [wire("R1.a", "R1.b"), wire("R1.a", "GND1.gnd")], "sweep-no-source", [], AC);
    const rectified: Part = { id: "V1", type: "sine", value: 1, frequency: 50, rectify: true };
    says([rectified, R1, GND], [wire("V1.+", "R1.a"), wire("R1.b", "V1.-"), wire("V1.-", "GND1.gnd")], "sweep-no-source", [], AC);
  });
});

it("gives every code it can find a help page", () => {
  const all = [
    codes([V1, R1], []),
    codes([V1, AM, OP, VM], [wire("V1.+", "V1.-")], AC),
    codes([V1, R1, GND, AM], [wire("A1.+", "R1.a"), wire("A1.-", "R1.b"), wire("R1.a", "V1.+")]),
  ].flat();
  for (const code of all) expect(errorOf(code), code).toBeDefined();
  expect(new Set(ERRORS.map((e) => e.code)).size).toBe(ERRORS.length);
});

describe("the guided check says more", () => {
  const SETUPS = circuits().flatMap(({ setups }) => setups);
  const divided = SETUPS.find((s) => s.id === "divider")!;
  const board: Placed[] = divided.circuit.parts.map((part) => ({ part, rotate: 0 }));
  const all = linksOf(divided.circuit);

  it("gives every problem what, which, why, how to fix it and a help page", () => {
    let seen = 0;
    for (const setup of SETUPS) {
      const placed: Placed[] = setup.circuit.parts.map((part) => ({ part, rotate: setup.layout[part.id].rotate ?? 0 }));
      const links = linksOf(setup.circuit);
      for (const broken of [[], links.slice(1), [...links, links[0] && wire(`${links[0].source}.${links[0].sourceHandle}`, `${links.at(-1)!.target}.${links.at(-1)!.targetHandle}`)]]) {
        const report = checkCircuit(setup.circuit, placed, broken);
        expect(report.ok ? report.codes : report.codes!.length > 0).toBe(report.ok ? undefined : true);
        for (const p of report.problems) {
          seen++;
          expect(p.text && p.why && p.fix, p.text).toBeTruthy();
          expect(errorOf(p.code), p.code).toBeDefined();
        }
      }
    }
    expect(seen).toBeGreaterThan(200);
  });

  it.each([
    ["part-missing", [], []],
    ["no-ground", board.filter((p) => p.part.type !== "ground"), all.filter((l) => l.target !== "GND" && l.source !== "GND")],
    ["unconnected", board, all.slice(1)],
    ["extra-wire", board, [...all, wire("R1.a", "R2.a")]],
    ["shorted-source", board, [...all, wire("V1.+", "V1.-")]],
  ] as [string, Placed[], Link[]][])("names a %s problem", (code, placed, links) => {
    expect(checkCircuit(divided.circuit, placed, links).codes).toContain(code);
  });
});
