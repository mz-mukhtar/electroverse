// Mirrors the Pydantic models in api/schema.py. The semiconductor parts that
// /api/simulate accepts are not on the bench yet, so they are not listed here.

export const TERMINALS = {
  resistor: ["a", "b"],
  vsource: ["+", "-"],
  ammeter: ["+", "-"],
  voltmeter: ["+", "-"],
  ground: ["gnd"],
} as const;

export type PartType = keyof typeof TERMINALS;

export type Part =
  | { id: string; type: "resistor"; value: number } // ohms
  | { id: string; type: "vsource"; value: number } // DC volts
  | { id: string; type: "ammeter" }
  | { id: string; type: "voltmeter" }
  | { id: string; type: "ground" };

export interface Terminal {
  part: string;
  terminal: (typeof TERMINALS)[PartType][number];
}

export interface Wire {
  from: Terminal;
  to: Terminal;
}

export type Analysis = { type: "op" }; // DC operating point

export interface Circuit {
  parts: Part[];
  wires: Wire[];
  analysis: Analysis;
}

export interface SimulationResult {
  /** Voltage of each node in volts; node "0" is ground. */
  nodes: Record<string, number>;
  /** Voltage at each terminal, keyed by terminalKey(). */
  terminals: Record<string, number>;
  /** Amperes flowing into the part at each terminal, keyed by terminalKey(). */
  currents: Record<string, number>;
}

export const terminalKey = (t: Terminal) => `${t.part}.${t.terminal}`;
