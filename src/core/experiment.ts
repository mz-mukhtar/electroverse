import type { ComponentType } from "react";
import type { Circuit } from "./circuit";

export interface Placement {
  x: number;
  y: number;
  /** Clockwise, in degrees. */
  rotate?: 0 | 90 | 180 | 270;
}

/** A hand-calculated value to compare with. It is never used as a simulation result. */
export interface Expected {
  label: string;
  measure: { part: string; quantity: "voltage" | "current" };
  /** Volts or amperes, positive from the part's first terminal (a or +) to its second. */
  value: number;
  /** Part values that differ from the circuit as it opens. */
  set?: Record<string, number>;
}

/** One wired circuit of an experiment. */
export interface Setup {
  id: string;
  title: string;
  steps: string[];
  circuit: Circuit;
  /** Where each part sits on the bench, keyed by part id. */
  layout: Record<string, Placement>;
  expected: Expected[];
}

/** Contents of an experiment *.json file. */
export interface Experiment {
  formatVersion: 1;
  id: string;
  title: string;
  objective: string;
  source: string;
  setups: Setup[];
}

export interface Lab {
  id: string;
  title: string;
  experiments: Experiment[];
  View: ComponentType;
}
