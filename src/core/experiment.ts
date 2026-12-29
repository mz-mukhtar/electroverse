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
   * rise, fall, oscfreq, oscperiod, pulse, triprise, tripfall. AC: gain, phase, lead, delay, pp, peakgain, peakfreq,
   * bandwidth, impedance. See tests/test_experiments.py for each definition.
   */
  stat?: string;
  /** Time in seconds or frequency in hertz. */
  at?: number;
  /** Peak-to-peak volts of the generator, for stat "pp" on an AC sweep. */
  input?: number;
  /** A second part: the current for "ratio", the input for "rise", "fall", "triprise" and "tripfall", the reference for "gain". */
  over?: string;
  overQuantity?: "voltage" | "current";
  /** For "cmrr": the source of the differential gain. */
  against?: string;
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
  /** Part values, or model names, that differ from the circuit as it opens. */
  set?: Record<string, number | string>;
  /** Analysis to run, when it differs from the circuit's. */
  analysis?: Analysis;
  /** Set when the simulation is known to disagree with the hand value. */
  mismatch?: string;
  /** The simulated value the experiment's note quotes. Tests check it against ngspice. */
  quoted?: number;
  /** Vary one value until a meter reads the target, then take the reading. */
  adjust?: { part: string; low: number; high: number; until: { part: string; quantity: "voltage" | "current"; value: number } };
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

/** What the lab menu needs to know about any experiment. */
export interface LabExperiment {
  id: string;
  title: string;
  /** One line saying what the experiment is for. */
  objective?: string;
  /** Why the experiment is not yet available to students. */
  coming?: string;
}

/** Contents of a circuit experiment *.json file. */
export interface Experiment extends LabExperiment {
  formatVersion: 1;
  objective: string;
  /** Where the circuits come from, for whoever maintains this file. It is not shown. */
  source: string;
  /** Shown to students above the experiment. */
  note?: string;
  setups: Setup[];
}

export type ViewTab = "manual" | "experiment";
/** An experiment's address also has a Solution tab, which the page draws itself. */
export type PageTab = ViewTab | "solution";
export type LabView = ComponentType<{ selected?: string; tab?: ViewTab }>;

export interface Lab {
  id: string;
  title: string;
  experiments: LabExperiment[];
  /** Shows one of this lab's experiments: its manual, or the experiment itself. */
  View: LabView;
}
