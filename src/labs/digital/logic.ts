// Runs the circuits on DigitalJS without drawing them.

import { Vector3vl } from "3vl";
import { HeadlessCircuit } from "digitaljs";
import type { LogicSetup } from "./circuits";

/** Enough gate updates for any of these circuits to settle. */
const LIMIT = 200;

export class Bench {
  private circuit: HeadlessCircuit;

  constructor(private setup: LogicSetup) {
    this.circuit = new HeadlessCircuit(structuredClone(setup.circuit));
    this.settle();
  }

  private settle() {
    for (let i = 0; this.circuit.hasPendingEvents; i++) {
      if (i === LIMIT) throw new Error("The circuit does not settle");
      void this.circuit.updateGates();
    }
  }

  /** Set some inputs together, let the gates settle and read every output. */
  apply(values: Record<string, 0 | 1>): Record<string, string> {
    for (const [id, value] of Object.entries(values)) this.circuit.setInput(id, Vector3vl.fromBin(String(value)));
    this.settle();
    return this.read();
  }

  read(): Record<string, string> {
    return Object.fromEntries(this.setup.outputs.map((id) => [id, this.circuit.getOutput(id).toBin()]));
  }
}

/** Every combination of the inputs, in counting order. */
export function combinations(inputs: string[]): Record<string, 0 | 1>[] {
  return Array.from({ length: 2 ** inputs.length }, (_, n) =>
    Object.fromEntries(inputs.map((id, i) => [id, ((n >> (inputs.length - 1 - i)) & 1) as 0 | 1])),
  );
}

export interface Table {
  caption: string;
  columns: string[];
  rows: string[][];
}

/** The table shown under each circuit, worked out by running it. */
export function table(setup: LogicSetup): Table {
  const names = (ids: string[]) => ids.map((id) => ({ nQ: "not Q", joined: "joined: not A", held: "held: not A" })[id] ?? id);
  const row = (values: Record<string, 0 | 1>, out: Record<string, string>) =>
    [...setup.inputs.map((id) => String(values[id])), ...setup.outputs.map((id) => out[id])];

  if (setup.id === "nand")
    return {
      caption: "Truth table",
      columns: names([...setup.inputs, ...setup.outputs]),
      rows: combinations(setup.inputs).map((v) => row(v, new Bench(setup).apply(v))),
    };

  if (setup.id === "latch")
    return {
      caption: "Every input, from each stored state",
      columns: ["Stored Q", "S", "R", "Q", "not Q"],
      rows: (["0", "1"] as const).flatMap((stored) =>
        combinations(setup.inputs).map((v) => {
          const bench = new Bench(setup);
          bench.apply(stored === "1" ? { S: 0, R: 1 } : { S: 1, R: 0 });
          bench.apply({ S: 1, R: 1 });
          return [stored, ...row(v, bench.apply(v))];
        }),
      ),
    };

  if (setup.id === "dff")
    return {
      caption: "Every input, then a rising clock edge",
      columns: ["Stored Q", "PRE", "CLR", "D", "Q before edge", "Q after edge", "not Q after"],
      rows: (["0", "1"] as const).flatMap((stored) =>
        combinations(["PRE", "CLR", "D"]).map((v) => {
          const bench = new Bench(setup);
          bench.apply({ PRE: 1, CLR: 1, D: Number(stored) as 0 | 1, CLK: 0 });
          bench.apply({ CLK: 1 });
          bench.apply({ CLK: 0 });
          const before = bench.apply(v);
          const after = bench.apply({ CLK: 1 });
          return [stored, String(v.PRE), String(v.CLR), String(v.D), before.Q, after.Q, after.nQ];
        }),
      ),
    };

  const bench = new Bench(setup);
  return {
    caption: "Successive clock edges",
    columns: ["VIN", "Q"],
    rows: Array.from({ length: 9 }, (_, i) => {
      const VIN = (i % 2) as 0 | 1;
      return [String(VIN), bench.apply({ VIN }).Q];
    }),
  };
}
