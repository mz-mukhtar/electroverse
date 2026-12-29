import type { ComponentType } from "react";
import type { Circuit, Terminal } from "./circuit";

export interface Placement {
  x: number;
  y: number;
  /** Clockwise, in degrees. */
  rotate?: 0 | 90 | 180 | 270;
}

/** Contents of an experiment *.json file. */
export interface Experiment {
  formatVersion: 1;
  id: string;
  title: string;
  objective: string;
  circuit: Circuit;
  /** Where each part sits on the bench, keyed by part id. */
  layout: Record<string, Placement>;
  /** Terminals whose voltages the student reads. */
  probes: { label: string; at: Terminal }[];
}

export interface Lab {
  id: string;
  title: string;
  experiments: Experiment[];
  View: ComponentType;
}
