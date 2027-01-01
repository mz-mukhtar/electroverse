// What one experiment of the machines lab is made of.

import type { PartSpec } from "./bench";

export interface Experiment {
  id: string;
  title: string;
  objective: string;
  /** The rating plate, a line each. */
  nameplate: [string, string][];
  /** Read before anything is switched on. */
  safety: string[];
  parts: PartSpec[];
}

// The safety rules of the manual that bear on these benches.
const ALWAYS = [
  "Connect the power source last, and disconnect it first.",
  "Turn the supply down to zero before you switch on.",
  "On a meter with several ranges, start on the highest.",
  "Never change the wiring of a live circuit.",
];
export const SAFETY = {
  transformer: [...ALWAYS, "Short-circuit the low-voltage side only with the supply at zero.",
    "Do not exceed a rated voltage or current by more than 25 %, even for a few seconds."],
  machine: [...ALWAYS, "Keep hands, jewellery and loose clothing clear of the shaft and couplings.",
    "Do not exceed a rated voltage or current by more than 25 %, even for a few seconds."],
};
