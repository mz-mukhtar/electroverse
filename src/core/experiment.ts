import type { ComponentType } from "react";
import type { Circuit, Terminal } from "./circuit";

/** Contents of an experiment *.json file. */
export interface Experiment {
  formatVersion: 1;
  id: string;
  title: string;
  objective: string;
  circuit: Circuit;
  /** Terminals whose voltages the student reads. */
  probes: { label: string; at: Terminal }[];
}

export interface Lab {
  id: string;
  title: string;
  experiments: Experiment[];
  View: ComponentType;
}
