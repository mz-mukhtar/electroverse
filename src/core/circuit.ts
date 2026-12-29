// Mirrors the Pydantic models in api/schema.py.

export const TERMINALS = {
  resistor: ["a", "b"],
  capacitor: ["a", "b"],
  inductor: ["a", "b"],
  vsource: ["+", "-"],
  step: ["+", "-"],
  sine: ["+", "-"],
  square: ["+", "-"],
  triangle: ["+", "-"],
  ammeter: ["+", "-"],
  voltmeter: ["+", "-"],
  ground: ["gnd"],
} as const;

export type PartType = keyof typeof TERMINALS;

export const SOURCES: PartType[] = ["vsource", "step", "sine", "square", "triangle"];

type Periodic = {
  id: string;
  value: number; // peak volts
  frequency: number; // hertz
  offset?: number;
};

export type Part =
  | { id: string; type: "resistor" | "capacitor" | "inductor"; value: number } // Ω, F, H
  | { id: string; type: "vsource"; value: number } // DC volts
  | { id: string; type: "step"; value: number; initial?: number; delay?: number }
  | (Periodic & { type: "sine"; rectify?: boolean })
  | (Periodic & { type: "square" | "triangle" })
  | { id: string; type: "ammeter" | "voltmeter" | "ground" };

export interface Terminal {
  part: string;
  terminal: string;
}

export interface Wire {
  from: Terminal;
  to: Terminal;
}

export type Analysis =
  | { type: "op" } // DC operating point
  | { type: "tran"; stop: number; step: number; start?: number } // seconds
  | { type: "ac"; source: string; start: number; stop: number; points: number; scale?: "log" | "linear" };

export interface Circuit {
  parts: Part[];
  wires: Wire[];
  analysis: Analysis;
}

export interface OpResult {
  type: "op";
  /** Voltage of each node in volts; node "0" is ground. */
  nodes: Record<string, number>;
  /** Voltage at each terminal, keyed by terminalKey(). */
  terminals: Record<string, number>;
  /** Amperes flowing into the part at each terminal, keyed by terminalKey(). */
  currents: Record<string, number>;
}

export interface TranResult {
  type: "tran";
  x: number[]; // seconds
  nodes: Record<string, number[]>;
  pins: Record<string, string>; // terminalKey() -> node
  currents: Record<string, number[]>;
}

export interface Phasors {
  re: number[];
  im: number[];
}

export interface AcResult {
  type: "ac";
  x: number[]; // hertz
  nodes: Record<string, Phasors>;
  pins: Record<string, string>;
  currents: Record<string, Phasors>;
}

export type SimulationResult = OpResult | TranResult | AcResult;

export const terminalKey = (t: Terminal) => `${t.part}.${t.terminal}`;
