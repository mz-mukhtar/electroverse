// What an oscilloscope shows for an input and a set of controls. A teaching
// illustration: it works from the settings, not from a circuit.

import { format } from "../units";
import type { Task } from "./tasks";
import type { Stage } from "./timeline";
import { RMS, steps125, waveAt, type Wave } from "./waves";

export const DIVISIONS = { across: 10, up: 8 };
export const VOLTS_PER_DIV = steps125(0.01, 5);
export const TIME_PER_DIV = steps125(1e-6, 0.1);
export const FREQUENCIES = steps125(10, 1e5);
/** For X-Y: Y's frequency as a multiple of X's. */
export const RATIOS = [0.5, 1, 1.5, 2, 3];
export const X_FREQUENCY = 1000;

export interface Scope {
  wave: Wave;
  frequency: number; // hertz
  vpp: number; // volts, peak to peak
  offset: number; // volts
  voltsPerDiv: number;
  timePerDiv: number;
  position: number; // divisions up
  level: number; // volts at the oscilloscope's input
  slope: "rising" | "falling";
  coupling: "DC" | "AC" | "GND";
  probe: 1 | 10;
  mode: "time" | "xy";
  ratio: number; // one of RATIOS
  phase: number; // degrees, of Y in X-Y mode
  /** Where the probe's ground clip is. */
  clip: "ground" | "supply";
}

export const START: Scope = {
  wave: "sine", frequency: 1000, vpp: 2, offset: 0,
  voltsPerDiv: 1, timePerDiv: 5e-4, position: 0, level: 0, slope: "rising", coupling: "DC", probe: 1,
  mode: "time", ratio: 1, phase: 90, clip: "ground",
};

const mean = (s: Scope) => (s.coupling === "DC" ? s.offset / s.probe : 0);
const peak = (s: Scope) => (s.coupling === "GND" ? 0 : s.vpp / 2 / s.probe);

/** Volts at the oscilloscope's input, a number of cycles into the signal. */
export const voltsAt = (s: Scope, cycles: number) => mean(s) + peak(s) * waveAt(s.wave, cycles);

/** The point in a cycle, from 0 to 1, where a sweep starts; undefined if the signal never crosses the level. */
export function triggerPoint(s: Scope): number | undefined {
  const samples = 2000;
  const sign = s.slope === "rising" ? 1 : -1;
  let before = sign * (voltsAt(s, -1e-9) - s.level);
  for (let i = 0; i <= samples; i++) {
    const now = sign * (voltsAt(s, i / samples) - s.level);
    if (before < 0 && now >= 0) {
      // A square wave jumps; the others are nearly straight between samples.
      const share = s.wave === "square" ? 1 : -before / (now - before);
      return Math.max(0, (i - 1 + share) / samples) % 1;
    }
    before = now;
  }
  return undefined;
}

export interface Trace {
  /** Divisions from the left edge and up from the centre line. */
  points: [number, number][];
  /** Too many cycles to see apart: the trace is a band between two heights. */
  band?: [number, number];
  triggered: boolean;
}

/** The trace on the screen. `drift` is where in a cycle an untriggered sweep happens to start. */
export function trace(s: Scope, drift = 0): Trace {
  const found = s.coupling === "GND" ? 0 : triggerPoint(s);
  const start = found ?? drift;
  const height = (volts: number) => volts / s.voltsPerDiv + s.position;
  const cycles = cyclesOnScreen(s);
  const triggered = found !== undefined;
  if (cycles > 60 && peak(s) > 0)
    return { points: [], band: [height(mean(s) - peak(s)), height(mean(s) + peak(s))], triggered };
  const count = 1000;
  const points = Array.from({ length: count + 1 }, (_, i): [number, number] => {
    const x = (i / count) * DIVISIONS.across;
    return [x, height(voltsAt(s, start + (x * cycles) / DIVISIONS.across))];
  });
  return { points, triggered };
}

export const cyclesOnScreen = (s: Scope) => s.frequency * s.timePerDiv * DIVISIONS.across;
/** Height of the trace in divisions, peak to peak. */
export const divisionsHigh = (s: Scope) => (2 * peak(s)) / s.voltsPerDiv;

/** What can be read off, with the probe's division put right. */
export function measurements(s: Scope) {
  const vpp = 2 * peak(s) * s.probe;
  const level = mean(s) * s.probe;
  return {
    vpp,
    mean: level,
    rms: Math.hypot(level, (vpp / 2) * RMS[s.wave]),
    frequency: s.frequency,
    period: 1 / s.frequency,
    /** Part of the trace is above or below the screen. */
    offScreen: Math.abs((mean(s) + peak(s)) / s.voltsPerDiv + s.position) > DIVISIONS.up / 2 + 1e-9 ||
      Math.abs((mean(s) - peak(s)) / s.voltsPerDiv + s.position) > DIVISIONS.up / 2 + 1e-9,
  };
}

/** The figure in X-Y mode: two sines of the input's size, over the time it takes to close. */
export function lissajous(s: Scope): [number, number][] {
  const size = peak(s) / s.voltsPerDiv;
  const count = 1200;
  // Every ratio offered closes within two cycles of X.
  return Array.from({ length: count + 1 }, (_, i) => {
    const t = (i / count) * 2;
    return [size * Math.sin(2 * Math.PI * t), size * Math.sin(2 * Math.PI * s.ratio * t + (s.phase * Math.PI) / 180)];
  });
}

export const FAULT = "The probe's ground clip is joined to earth through the oscilloscope's mains lead. On the supply's " +
  "positive terminal it is a short circuit: sparks, a burnt clip, and a blown fuse or a damaged circuit.";

const near = (a: number, b: number) => Math.abs(a - b) < 0.02 * Math.abs(b) + 1e-9;

export const TASKS: Task<Scope>[] = [
  {
    text: "Show the 1 kHz, 2 V peak-to-peak sine 4 divisions high, with exactly 2 cycles across the screen.",
    check: (s) => {
      if (s.mode === "xy") return "The screen is in X-Y mode. Go back to volts against time.";
      if (s.wave !== "sine" || s.frequency !== 1000 || !near(s.vpp, 2)) return "Put the input back to a 1 kHz sine of 2 V peak to peak.";
      if (s.coupling === "GND") return "The input is set to GND, so the signal is disconnected.";
      if (!near(divisionsHigh(s), 4))
        return `The trace is ${Number(divisionsHigh(s).toPrecision(3))} divisions high. Height is volts ÷ volts per division` +
          (s.probe === 10 ? ", and the ×10 probe has already divided the volts by ten." : ".");
      if (!near(cyclesOnScreen(s), 2))
        return `There are ${Number(cyclesOnScreen(s).toPrecision(3))} cycles. The screen is 10 × time per division wide, and one cycle takes 1 ms.`;
      return measurements(s).offScreen ? "Part of the trace is off the screen: move the position back." : true;
    },
  },
  {
    text: "Make the trace start on a falling edge, at +0.5 V, and stand still.",
    check: (s) => {
      if (s.mode === "xy") return "There is no trigger in X-Y mode. Go back to volts against time.";
      if (s.slope !== "falling") return "The trigger slope is still rising.";
      if (triggerPoint(s) === undefined || s.coupling === "GND")
        return "The trace drifts: the trigger level is outside the signal, so it is never crossed.";
      return near(s.level, 0.5) || `It triggers at ${format(s.level, "V")}. Set the level to 0.5 V.`;
    },
  },
  {
    text: "In X-Y mode, make a figure that touches the top edge twice and the side once.",
    check: (s) => {
      if (s.mode !== "xy") return "Switch the display to X-Y first.";
      if (s.coupling === "GND") return "The inputs are set to GND, so there is only a dot.";
      if (s.ratio === 2) return Math.abs(s.phase - 90) < 30 ? "Near 90° the figure folds onto itself and the two peaks merge. Turn the phase further." : true;
      return `Y is ${s.ratio} times the frequency of X. Touches along the top count Y's cycles for each cycle of X.`;
    },
  },
];

// --- How it works: a cathode ray tube -----------------------------------------

export const CRT_STAGES: Stage[] = [
  { seconds: 4, text: "The electron gun heats a cathode and shoots a narrow beam at the screen, which glows where it lands." },
  { seconds: 5, text: "The signal on the vertical plates bends the beam up and down, so the dot moves in a line." },
  { seconds: 5, text: "A sawtooth on the horizontal plates moves the dot from left to right at a steady speed." },
  { seconds: 6, text: "With both at once, the dot draws the signal against time." },
  { seconds: 3, text: "At the end of the sweep the beam is switched off and flies back to the left, ready to draw again." },
];

export interface Beam {
  /** How far along the tube the beam has got, from 0 to 1. */
  reach: number;
  on: boolean;
  /** Voltages on the plates, from -1 to 1. */
  vertical: number;
  horizontal: number;
  /** How much of the sweep has been drawn, from 0 to 1. */
  drawn: number;
}

/** The signal shown in the animation: two cycles for each sweep. */
export const crtSignal = (sweep: number) => 0.8 * Math.sin(4 * Math.PI * sweep);

export function crt(stage: number, progress: number): Beam {
  const base = { reach: 1, on: true, vertical: 0, horizontal: 0, drawn: 0 };
  if (stage === 0) return { ...base, reach: Math.min(1, progress * 2.5) };
  if (stage === 1) return { ...base, vertical: crtSignal(progress * 1.5) };
  if (stage === 2) return { ...base, horizontal: 2 * progress - 1, drawn: progress };
  if (stage === 3) return { ...base, horizontal: 2 * progress - 1, vertical: crtSignal(progress), drawn: progress };
  return { ...base, on: false, horizontal: 1 - 2 * progress, drawn: 1 };
}
