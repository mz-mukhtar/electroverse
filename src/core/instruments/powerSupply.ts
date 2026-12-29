// A bench supply holding its voltage, or its current when the load asks for
// more than the limit. A teaching illustration, not a circuit simulation.

import { format } from "../units";
import type { Task } from "./tasks";
import type { Stage } from "./timeline";

export type Load = "open" | 1000 | 100 | 10 | "short";
export const LOADS: [Load, string][] = [["open", "Open"], [1000, "1 kΩ"], [100, "100 Ω"], [10, "10 Ω"], ["short", "Short"]];

export interface Supply {
  volts: number; // the voltage setting, 0 to 30
  limit: number; // the current limit, 0 to 1 A
  on: boolean;
  load: Load;
}

export const START: Supply = { volts: 12, limit: 0.5, on: false, load: "open" };

/** An ordinary laboratory resistor's rating. */
export const RATING = 0.25;
/** Far beyond it, the resistor burns while you watch. */
const BURNS = 2;

export interface Output {
  /** Constant voltage or constant current; off when the output is. */
  mode: "CV" | "CC" | "off";
  volts: number;
  amps: number;
  /** Heat in the load. */
  watts: number;
  warning?: string;
}

const RESISTANCE = (load: Load) => (load === "open" ? Infinity : load === "short" ? 0 : load);

export function output(s: Supply): Output {
  if (!s.on) return { mode: "off", volts: 0, amps: 0, watts: 0 };
  const ohms = RESISTANCE(s.load);
  // With no volts set there is nothing to push a current, even into a short.
  const wanted = s.volts === 0 ? 0 : s.volts / ohms;
  const limited = wanted > s.limit;
  const amps = limited ? s.limit : wanted;
  const volts = limited ? s.limit * ohms : s.volts;
  const watts = volts * amps;
  return {
    mode: limited ? "CC" : "CV", volts, amps, watts,
    warning: watts > RATING
      ? `${format(watts, "W")} in a ¼ W resistor: it is too hot to touch and will not last. Use a power resistor, or less voltage.`
      : s.load === "short" && limited ? `The output is shorted. The limit holds the current at ${format(amps, "A")}.` : undefined,
  };
}

export const burns = (s: Supply) => output(s).watts > BURNS;

export const FAULT = "The resistor is far beyond its ¼ W rating. It smokes, chars and fails, and it can burn your fingers " +
  "and the breadboard. Work out V² ÷ R before you switch on.";

const near = (a: number, b: number) => Math.abs(a - b) < 1e-3 + 0.005 * Math.abs(b);

export const TASKS: Task<Supply>[] = [
  {
    text: "Give a 1 kΩ load 5 V, with the current limit no higher than 50 mA.",
    check: (s) => {
      if (s.load !== 1000) return "Connect the 1 kΩ load.";
      if (s.limit > 0.05) return `The limit is ${format(s.limit, "A")}. A low limit saves your parts if the wiring is wrong.`;
      if (!near(s.volts, 5)) return `The voltage is set to ${format(s.volts, "V")}.`;
      if (!s.on) return "The settings are right. Now switch the output on.";
      return output(s).mode === "CV" || "It is in constant current: the limit is below the 5 mA this load needs.";
    },
  },
  {
    text: "Hold exactly 50 mA in a 100 Ω load, whatever the voltage knob says: constant current.",
    check: (s) => {
      if (s.load !== 100) return "Connect the 100 Ω load.";
      if (!s.on) return "The output is off.";
      const now = output(s);
      if (now.mode === "CV") return `The load takes ${format(now.amps, "A")}, below the limit, so the voltage is held instead. Lower the limit or raise the voltage.`;
      return near(now.amps, 0.05) || `The current is held at ${format(now.amps, "A")}. The limit sets it.`;
    },
  },
  {
    text: "Set the limit to 200 mA the way it is done on a real bench: with the output shorted, reading the ammeter.",
    check: (s) => {
      if (s.load !== "short") return "Short the output. With the limit working, that is safe on a bench supply.";
      if (!s.on) return "Switch the output on to see a current.";
      const now = output(s);
      if (now.mode !== "CC") return "Turn the voltage up a little: with none, no current flows.";
      return near(now.amps, 0.2) || `The ammeter shows ${format(now.amps, "A")}. Turn the current limit.`;
    },
  },
];

// --- How it works: from the mains to a steady voltage ---------------------------

export const SUPPLY_STAGES: Stage[] = [
  { seconds: 4, text: "The mains is a large alternating voltage: 220 V, 50 times a second." },
  { seconds: 4, text: "The transformer brings it down to a safe size, and separates the output from the mains." },
  { seconds: 4, text: "Four diodes in a bridge turn every negative half over, so the voltage has one direction." },
  { seconds: 4, text: "The capacitor fills at each peak and feeds the circuit in between. Only a ripple is left." },
  { seconds: 4, text: "The regulator takes off the ripple and holds the voltage where the knob is set." },
  { seconds: 4, text: "At the terminals the voltage is steady, whatever the mains and the load do within their limits." },
];

const DROOP = 0.35;

/** The voltage after a stage, from -1 to 1 of the drawing's height, a number of mains cycles in. */
export function waveAfter(stage: number, cycles: number): number {
  const mains = Math.sin(2 * Math.PI * cycles);
  if (stage === 0) return mains;
  if (stage === 1) return 0.6 * mains;
  const rectified = Math.abs(mains);
  if (stage === 2) return 0.6 * rectified;
  // Peaks come twice a cycle. After each the capacitor falls until the next half wave overtakes it.
  const sincePeak = (((cycles - 0.25) * 2) % 1 + 1) % 1;
  if (stage === 3) return 0.6 * Math.max(rectified, 1 - DROOP * sincePeak);
  return 0.3;
}
