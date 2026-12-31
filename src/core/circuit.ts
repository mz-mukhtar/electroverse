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
  diode: ["a", "k"],
  zener: ["a", "k"],
  bjt: ["c", "b", "e"],
  opamp: ["+", "-", "vcc", "vee", "out"],
  timer555: ["gnd", "trig", "out", "reset", "ctrl", "thr", "dis", "vcc"], // pins 1 to 8
  nand: ["a", "b", "out"],
  oneshot: ["qn", "a1", "a2", "b", "q", "gnd", "rint", "cext", "rcext", "vcc"], // pins 1, 3-7, 9-11 and 14
  ground: ["gnd"],
} as const;

export type PartType = keyof typeof TERMINALS;

export const SOURCES: PartType[] = ["vsource", "step", "sine", "square", "triangle"];

/** Terminals that may stay open, as the control pin of a 555 usually does. */
export const MAY_BE_OPEN: Partial<Record<PartType, readonly string[]>> = { timer555: ["ctrl"], oneshot: ["qn", "q", "rint"] };

/** The models the server holds in api/models/. The browser only sends a name. */
export const MODELS = {
  diode: ["1N4001"],
  zener: ["ZENER6V2"],
  // The numbered BC107s differ only in current gain (260 without a number).
  bjt: ["BC107", "BC107-160", "BC107-300", "BC107-450", "BD237", "BD234"],
  opamp: ["LM741"],
  timer555: ["NE555"],
  nand: ["SN7400"],
  oneshot: ["SN74121"],
} as const;

/** The output of a part that has one. Its voltage is measured to ground. */
export const OUTPUTS: Partial<Record<PartType, string>> = { opamp: "out", timer555: "out", nand: "out", oneshot: "q" };

export const PNP = ["BD234"];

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
  | (Periodic & { type: "square"; duty?: number }) // percent of a period at the high level, 50 if absent
  | (Periodic & { type: "triangle" })
  | { id: string; type: keyof typeof MODELS; model: string }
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
  /** Times in seconds. `accurate` solves to a tighter tolerance: slower, for circuits that need it. */
  | { type: "tran"; stop: number; step: number; start?: number; accurate?: boolean }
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
