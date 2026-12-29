import type { ComponentType } from "react";
import type { Analysis, Circuit } from "./circuit";

export interface Placement {
  x: number;
  y: number;
  /** Clockwise, in degrees. */
  rotate?: 0 | 90 | 180 | 270;
}

/** How a hand-calculated value is read from a result. */
export interface Measure {
  part: string;
  quantity: "voltage" | "current";
  /**
   * Absent: the DC value. Transient: at, peak, pp, mean, rms, acrms, rectmean,
   * rise, fall. AC: gain, phase, lead, delay, pp, peakgain, peakfreq,
   * bandwidth, impedance. See tests/test_experiments.py for each definition.
   */
  stat?: string;
  /** Time in seconds or frequency in hertz. */
  at?: number;
  /** Peak-to-peak volts of the generator, for stat "pp" on an AC sweep. */
  input?: number;
  /** A second part: the current for "ratio", the input for "rise" and "fall". */
  over?: string;
}

/** A hand-calculated value to compare with. It is never used as a simulation result. */
export interface Expected {
  label: string;
  measure: Measure;
  /** SI units (or degrees), positive from the first terminal to the second. */
  value: number;
  unit?: "V" | "A" | "Ω" | "Hz" | "s" | "°" | "";
  /** Half of the last digit the hand calculation shows, or 0.5% if larger. */
  tolerance?: number;
  /** Part values that differ from the circuit as it opens. */
  set?: Record<string, number>;
  /** Analysis to run, when it differs from the circuit's. */
  analysis?: Analysis;
  /** Set when the simulation is known to disagree with the hand value. */
  mismatch?: string;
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
  /** What the plot shows first. */
  plot?: { ch1: string; ch2?: string; mode?: "time" | "xy" };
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
