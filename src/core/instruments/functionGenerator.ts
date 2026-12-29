// A function generator: its settings, its 50 Ω output resistance and what
// reaches the load. A teaching illustration, not a circuit simulation.

import { format } from "../units";
import type { Task } from "./tasks";
import type { Stage } from "./timeline";
import { waveAt, type Wave } from "./waves";

export type Load = "open" | 1000 | 50 | "supply";
export const LOADS: [Load, string][] = [["open", "Open"], [1000, "1 kΩ"], [50, "50 Ω"], ["supply", "12 V supply"]];
export const RANGES: [number, string][] = [[1, "×1"], [10, "×10"], [100, "×100"], [1e3, "×1k"], [1e4, "×10k"], [1e5, "×100k"]];

export interface Generator {
  wave: Wave;
  dial: number; // 1 to 10
  range: number;
  vpp: number; // peak to peak, with nothing connected
  offset: number;
  load: Load;
}

export const START: Generator = { wave: "sine", dial: 5, range: 100, vpp: 6, offset: 0, load: "open" };

export const OUTPUT_OHMS = 50;
/** The output amplifier reaches no further than this, before the output resistance. */
export const LIMIT = 10;

export const frequency = (g: Generator) => Number((g.dial * g.range).toPrecision(4));

/** The share of the generator's own voltage that reaches the load. */
export const share = (load: Load) => (typeof load === "number" ? load / (load + OUTPUT_OHMS) : 1);

/** The voltage at the output, a number of cycles in; `open` leaves the load off. */
export function voltageAt(g: Generator, cycles: number, open = false): number {
  const wanted = g.offset + (g.vpp / 2) * waveAt(g.wave, cycles);
  return Math.min(LIMIT, Math.max(-LIMIT, wanted)) * (open ? 1 : share(g.load));
}

export const clips = (g: Generator) => Math.abs(g.offset) + g.vpp / 2 > LIMIT + 1e-9;

export function measurements(g: Generator) {
  const [high, low] = [voltageAt(g, 0.25), voltageAt(g, 0.75)];
  const count = 2000;
  let squares = 0;
  for (let i = 0; i < count; i++) squares += voltageAt(g, (i + 0.5) / count) ** 2;
  return {
    period: 1 / frequency(g), high, low, vpp: high - low,
    /** The furthest the voltage goes from zero, offset included. */
    peak: Math.max(Math.abs(high), Math.abs(low)),
    rms: Math.sqrt(squares / count),
  };
}

/** Volts to a division for the small screen. It follows the settings and not the load, so a load's effect shows. */
export function voltsPerDiv(g: Generator): number {
  const top = Math.min(LIMIT, Math.abs(g.offset) + g.vpp / 2);
  return [0.05, 0.1, 0.2, 0.5, 1, 2, 5].find((v) => top <= 3.5 * v) ?? 5;
}

/** Something worth pointing out about the output. */
export function note(g: Generator): string | undefined {
  if (clips(g)) return `The amplifier stops at ±${LIMIT} V, so the wave is cut off flat. Use less amplitude or less offset.`;
  if (g.load === 50) return "The 50 Ω inside the generator and the 50 Ω load share the voltage equally, so half of it is lost.";
  if (g.load === 1000) return "A 1 kΩ load takes little current, so only about 5 % of the voltage is lost in the 50 Ω inside.";
  return undefined;
}

export const FAULT = "The generator's output is on a 12 V supply. The supply drives about 240 mA back through its 50 Ω output " +
  "resistance, close to 3 W, and burns out the output stage. Never join an output to a supply or to another output.";

/** Whether a person can hear this frequency. */
export const audible = (hertz: number) => hertz >= 20 && hertz <= 20_000;

/** A gentle loudspeaker level, from 0 to 0.12; a square wave sounds far louder than a sine of the same height. */
export const loudness = (g: Generator) =>
  audible(frequency(g)) ? 0.12 * Math.min(1, g.vpp / 10) * (g.wave === "square" ? 0.4 : 1) : 0;

const near = (a: number, b: number, within = 0.02) => Math.abs(a - b) <= within * Math.max(1, Math.abs(b));

export const TASKS: Task<Generator>[] = [
  {
    text: "Make a 1 kHz sine of 2 V peak to peak, with no offset and nothing connected.",
    check: (g) => {
      if (g.load !== "open") return "Disconnect the load.";
      if (g.wave !== "sine") return `The waveform is ${g.wave}.`;
      if (!near(frequency(g) / 1000, 1, 0.001)) return `The frequency is ${format(frequency(g), "Hz")}. It is the dial times the range.`;
      if (g.offset !== 0) return "The offset moves the whole wave. Set it to zero.";
      return near(g.vpp, 2) || (near(g.vpp, 4)
        ? "That is 2 V peak, which is 4 V peak to peak. Halve it." : `The amplitude is ${format(g.vpp, "V")} peak to peak.`);
    },
  },
  {
    text: "Get 5 V peak to peak across a 50 Ω load.",
    check: (g) => {
      if (g.load !== 50) return "Connect the 50 Ω load.";
      if (clips(g)) return "The wave is cut off. Set the offset to zero.";
      const { vpp } = measurements(g);
      return near(vpp, 5) || `The load gets ${format(vpp, "V")} peak to peak. Half of the setting is lost inside the generator.`;
    },
  },
  {
    text: "Make a 10 kHz square wave that goes from 0 V to 5 V, as a logic circuit needs.",
    check: (g) => {
      if (g.wave !== "square") return `The waveform is ${g.wave}.`;
      if (!near(frequency(g) / 10_000, 1, 0.001)) return `The frequency is ${format(frequency(g), "Hz")}.`;
      const { high, low } = measurements(g);
      if (near(high, 5) && near(low, 0)) return true;
      return `It goes from ${format(low, "V")} to ${format(high, "V")}. ` +
        (near(high - low, 5) ? "Use the offset to lift it." : "Set the height first, then lift it with the offset.");
    },
  },
];

// --- How it works: a triangle first, then the other two from it -----------------

export const GENERATOR_STAGES: Stage[] = [
  { seconds: 5, text: "A steady current charges a capacitor, so its voltage climbs in a straight line." },
  { seconds: 5, text: "At the top level a comparator switches over. The current now drains the capacitor, just as steadily." },
  { seconds: 6, text: "Round and round, this is the triangle wave. The comparator's own output, high then low, is the square wave." },
  { seconds: 6, text: "A shaping circuit bends the triangle more and more towards its peaks, which rounds it into a sine." },
  { seconds: 6, text: "The frequency knob sets the current: more current fills the capacitor sooner, so the cycles come faster." },
];

/** Cycles completed a share of the way through a stage. The capacitor starts empty. */
export function cyclesIn(stage: number, progress: number): number {
  if (stage === 0) return 0.5 * progress;
  if (stage === 1) return 0.5 + 0.5 * progress;
  if (stage === 4) return progress < 0.5 ? 2 * progress : 1 + 8 * (progress - 0.5);
  return 3 * progress;
}

/** The capacitor's voltage, the comparator's output and the shaped sine, each from -1 to 1. */
export function inside(cycles: number) {
  const triangle = waveAt("triangle", cycles - 0.25);
  const charging = cycles - Math.floor(cycles) < 0.5;
  return { triangle, charging, square: charging ? 1 : -1, sine: Math.sin((Math.PI / 2) * triangle) };
}
