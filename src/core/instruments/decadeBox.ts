// A decade resistance box across 10 V, with an ammeter, and an unknown resistor
// that can take its place. A teaching illustration, not a circuit simulation.

import { format } from "../units";
import { ease } from "./needle";
import type { Task } from "./tasks";
import type { Stage } from "./timeline";

/** The size of one step on each dial. */
export const STEPS = [1000, 100, 10, 1] as const;
export const MOST = 10;
/** The figure each dial points at, 0 to 10, in the order of STEPS. */
export type Dials = readonly [number, number, number, number];

export const ohmsOf = (dials: Dials) => dials.reduce((sum, n, i) => sum + n * STEPS[i], 0);
export const turn = (dials: Dials, dial: number, to: number) => dials.map((n, i) => (i === dial ? to : n)) as unknown as Dials;

export interface Box {
  dials: Dials;
  connected: "box" | "unknown";
  /** The unknown has been connected at least once, so its current is known. */
  seen: boolean;
}

export const START: Box = { dials: [1, 0, 0, 0], connected: "box", seen: false };

export const SUPPLY = 10;
export const UNKNOWN = 680;
/** The most heat one resistor inside the box can give off, in watts. */
export const RATING = 1;

export const connect = (s: Box, connected: Box["connected"]): Box => ({ ...s, connected, seen: s.seen || connected === "unknown" });

export const amps = (s: Box) => SUPPLY / (s.connected === "box" ? ohmsOf(s.dials) : UNKNOWN);
/** The ammeter's display, in mA; OL when there is nothing to limit the current. */
export const shown = (s: Box) => (Number.isFinite(amps(s)) ? (amps(s) * 1000).toFixed(2) : "OL");

/** Heat in the hottest resistor inside the box. They are in series, so it is one of the largest step in use. */
export function hottest(s: Box): number {
  const step = STEPS.find((_, i) => s.dials[i] > 0);
  if (s.connected !== "box" || !step) return 0;
  return (SUPPLY ** 2 * step) / ohmsOf(s.dials) ** 2;
}

export function faultOf(s: Box): string | undefined {
  if (s.connected !== "box") return undefined;
  if (ohmsOf(s.dials) === 0)
    return "Every dial is at 0, so the box is a plain wire across the supply: a short circuit. The current burns the switch " +
      "contacts inside it. When you change dials, turn the new one up before you turn the old one down.";
  const watts = hottest(s);
  if (watts <= RATING) return undefined;
  const step = STEPS.find((_, i) => s.dials[i] > 0)!;
  return `Each ${format(step, "Ω")} resistor in use gives off ${format(watts, "W")}, and it is made for ${format(RATING, "W")}. ` +
    "It overheats, and the box is no longer accurate. Work out I² × R of the largest step before you switch on.";
}

export const recover = (s: Box): Box => ({ ...s, dials: START.dials });

export const TASKS: Task<Box>[] = [
  {
    text: "Set the box to 235 Ω.",
    check: (s) => ohmsOf(s.dials) === 235 ||
      `The box is at ${ohmsOf(s.dials)} Ω. Turn a smaller dial up before you turn × 1000 down, so that it never passes 0 Ω.`,
  },
  {
    text: "Make the current 20 mA.",
    check: (s) => {
      if (s.connected !== "box") return "The unknown resistor is in the circuit. Connect the box.";
      return shown(s) === "20.00" || `The ammeter shows ${shown(s)} mA. Ohm's law gives the resistance: 10 V ÷ 20 mA.`;
    },
  },
  {
    text: "Find the unknown resistor by substitution: switch between it and the box until the current is the same.",
    check: (s) => {
      if (!s.seen) return "Connect the unknown resistor first, and note its current.";
      if (s.connected !== "box") return `The unknown takes ${shown(s)} mA. Now connect the box and turn the dials until it takes the same.`;
      const [box, unknown] = [shown(s), shown({ ...s, connected: "unknown" })];
      if (box === unknown) return true;
      return `The box takes ${box} mA and the unknown ${unknown} mA: the box is too ${Number(box) > Number(unknown) ? "low" : "high"}.`;
    },
  },
];

// --- How it works: ten resistors behind each dial, and the dials in a row --------

export const BOX_STAGES: Stage[] = [
  { seconds: 5, text: "Behind each dial are ten equal resistors in a row. The dial moves a contact along them." },
  { seconds: 5, text: "The current goes through the resistors before the contact and leaves there. At 2 on × 100, that is 200 Ω." },
  { seconds: 6, text: "The dials follow one another in series, so they add up: 200 + 30 + 5 = 235 Ω." },
  { seconds: 6, text: "Turn × 100 down to 1 and the box has 135 Ω. Less resistance, more current." },
];

/** The dials in the animation, and how far the current has moved, in lengths of the drawn wire. */
export function film(stage: number, progress: number): { dials: Dials; moved: number } {
  const hundreds = stage === 0 ? Math.round(ease(0, 2, progress)) : stage === 3 && progress >= 0.3 ? 1 : 2;
  const dials: Dials = [0, hundreds, stage < 2 ? 0 : 3, stage < 2 ? 0 : 5];
  // As fast as the current is large. In the last stage it changes on the way.
  const speed = (ohms: number) => 0.12 * (235 / ohms);
  const seconds = BOX_STAGES[stage].seconds;
  if (stage === 0) return { dials, moved: 0 };
  if (stage < 3) return { dials, moved: seconds * progress * speed(235) };
  return { dials, moved: seconds * (Math.min(progress, 0.3) * speed(235) + Math.max(0, progress - 0.3) * speed(135)) };
}
