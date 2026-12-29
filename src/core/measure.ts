// Reads a calculated value's counterpart from a simulation, as
// tests/test_experiments.py defines each reading. Every number returned comes
// from the simulator's reply; nothing is computed in place of it.

import { OUTPUTS, TERMINALS, type Circuit, type SimulationResult } from "./circuit";
import type { Expected, Measure, Setup } from "./experiment";

export type Simulate = (circuit: Circuit) => Promise<SimulationResult>;

interface Complex {
  re: number;
  im: number;
}

const size = (z: Complex) => Math.hypot(z.re, z.im);
const divide = (a: Complex, b: Complex): Complex => {
  const d = b.re * b.re + b.im * b.im;
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
};

const max = (y: number[]) => y.reduce((a, b) => Math.max(a, b), -Infinity);
const min = (y: number[]) => y.reduce((a, b) => Math.min(a, b), Infinity);

export function interpolate(x: number[], y: number[], at: number): number {
  for (let i = 1; i < x.length; i++)
    if (x[i] >= at - Math.abs(at) * 1e-9) return y[i - 1] + ((at - x[i - 1]) / (x[i] - x[i - 1])) * (y[i] - y[i - 1]);
  if (Math.abs(at - x[x.length - 1]) > Math.abs(at) * 1e-6 + 1e-12) throw new Error(`${at} is outside the recording`);
  return y[y.length - 1];
}

/** Time average of y (or y squared), exact for straight lines between samples. */
function average(x: number[], y: number[], power: 1 | 2 = 1): number {
  let total = 0;
  for (let i = 1; i < x.length; i++) {
    const [a, b] = [y[i - 1], y[i]];
    total += (x[i] - x[i - 1]) * (power === 1 ? (a + b) / 2 : (a * a + a * b + b * b) / 3);
  }
  return total / (x[x.length - 1] - x[0]);
}

function rectifiedAverage(x: number[], y: number[]): number {
  const fx: number[] = [];
  const fy: number[] = [];
  for (let i = 1; i < x.length; i++)
    for (let k = 0; k < 8; k++) {
      fx.push(x[i - 1] + ((x[i] - x[i - 1]) * k) / 8);
      fy.push(Math.abs(y[i - 1] + ((y[i] - y[i - 1]) * k) / 8));
    }
  fx.push(x[x.length - 1]);
  fy.push(Math.abs(y[y.length - 1]));
  return average(fx, fy);
}

/** 10% to 90% of the output's step at the first matching edge of the source. */
function edgeTime(x: number[], y: number[], source: number[], rising: boolean): number {
  const middle = (max(source) + min(source)) / 2;
  const high = source.map((v) => v > middle);
  const switches = x.map((_, i) => i).filter((i) => i > 0 && high[i] !== high[i - 1]);
  const at = switches.find((i) => high[i] === rising);
  if (at === undefined) throw new Error("No edge in the recording");
  const end = switches.find((i) => i > at) ?? x.length;
  const before = y[at - 1];
  const after = (rising ? max : min)(y.slice(at, end));
  const crossing = (share: number) => {
    const level = before + share * (after - before);
    for (let i = at; i < end; i++)
      if (rising ? y[i] >= level : y[i] <= level)
        return x[i - 1] + ((level - y[i - 1]) / (y[i] - y[i - 1])) * (x[i] - x[i - 1]);
    throw new Error("No edge in the recording");
  };
  return crossing(0.9) - crossing(0.1);
}

/** The peak and the width of the region within 3 dB of it. */
function band(x: number[], gain: number[]) {
  let top = 0;
  for (let i = 1; i < x.length; i++) if (gain[i] > gain[top]) top = i;
  const level = gain[top] / Math.SQRT2;
  const [low, high] = [-1, 1].map((step) => {
    let i = top;
    while (gain[i] >= level) {
      i += step;
      if (i < 0 || i >= x.length) throw new Error("The sweep is too narrow to find the bandwidth");
    }
    const share = (gain[i - step] - level) / (gain[i - step] - gain[i]);
    return x[i - step] + share * (x[i] - x[i - step]);
  });
  return { frequency: x[top], gain: gain[top], width: high - low };
}

/** How long y stays above the middle of its swing: the mean of the complete pulses. */
function pulseWidth(x: number[], y: number[]): number {
  const middle = (max(y) + min(y)) / 2;
  const widths: number[] = [];
  let start: number | undefined;
  for (let i = 1; i < x.length; i++) {
    if (y[i - 1] < middle === y[i] < middle) continue;
    const at = x[i - 1] + ((middle - y[i - 1]) / (y[i] - y[i - 1])) * (x[i] - x[i - 1]);
    if (y[i] >= middle) start = at;
    else if (start !== undefined) widths.push(at - start);
  }
  if (!widths.length) throw new Error("No complete pulse in the recording");
  return widths.reduce((a, b) => a + b) / widths.length;
}

/** What the input is when y rises, or falls, through the middle of its swing: the mean over the recording. */
function tripLevel(y: number[], input: number[], rising: boolean): number {
  const [low, high] = [min(y), max(y)];
  if (!(high - low > 0.1)) throw new Error("The output does not switch");
  const middle = (low + high) / 2;
  const levels: number[] = [];
  for (let i = 1; i < y.length; i++) {
    if (y[i - 1] < middle === y[i] < middle || y[i] >= middle !== rising) continue;
    levels.push(input[i - 1] + ((middle - y[i - 1]) / (y[i] - y[i - 1])) * (input[i] - input[i - 1]));
  }
  if (!levels.length) throw new Error("The output does not switch");
  return levels.reduce((a, b) => a + b) / levels.length;
}

/** The times at which y rises through the middle of its swing. */
function crossings(x: number[], y: number[]): number[] {
  const [low, high] = [min(y), max(y)];
  if (!(high - low > 0.1)) throw new Error("It does not oscillate");
  const [middle, margin] = [(high + low) / 2, (high - low) / 10];
  const times: number[] = [];
  let armed = false;
  for (let i = 1; i < x.length; i++) {
    armed = armed || y[i] < middle - margin;
    if (armed && y[i - 1] < middle && middle <= y[i]) {
      times.push(x[i - 1] + ((middle - y[i - 1]) / (y[i] - y[i - 1])) * (x[i] - x[i - 1]));
      armed = false;
    }
  }
  if (times.length <= 2) throw new Error("Too few cycles to measure the frequency");
  return times;
}

function crossingFrequency(x: number[], y: number[]): number {
  const times = crossings(x, y);
  return (times.length - 1) / (times[times.length - 1] - times[0]);
}

/** The mean period, leaving out the first, which is start-up. */
function steadyPeriod(x: number[], y: number[]): number {
  const times = crossings(x, y);
  return (times[times.length - 1] - times[1]) / (times.length - 2);
}

/** Where the gain first falls 3 dB below its value at `middle` hertz. */
function cutoff(x: number[], gain: number[], middle: number, direction: 1 | -1): number {
  const level = interpolate(x, gain, middle) / Math.SQRT2;
  let i = 0;
  for (let k = 1; k < x.length; k++) if (Math.abs(Math.log(x[k] / middle)) < Math.abs(Math.log(x[i] / middle))) i = k;
  while (gain[i] >= level) {
    i += direction;
    if (i < 0 || i >= x.length) throw new Error("The sweep is too narrow to find the cut-off");
  }
  const share = (gain[i - direction] - level) / (gain[i - direction] - gain[i]);
  return x[i - direction] * (x[i] / x[i - direction]) ** share;
}

/** The voltage or current of a part that a measure names: a number, samples or phasors. */
function signal(circuit: Circuit, result: SimulationResult, partId: string, quantity: string, stat?: string): number | number[] | Complex[] {
  const type = circuit.parts.find((p) => p.id === partId)!.type;
  const pins = TERMINALS[type].map((t) => `${partId}.${t}`);
  if (quantity === "current") {
    if (result.type === "ac") {
      const found = result.currents[pins[0]];
      return found.re.map((re, i) => ({ re, im: found.im[i] }));
    }
    return result.currents[pins[0]];
  }
  let [high, low]: (string | undefined)[] = pins;
  if (type !== "opamp" && OUTPUTS[type]) [high, low] = [`${partId}.${OUTPUTS[type]}`, undefined];
  if (type === "bjt") {
    // Terminals are c, b, e.
    if (stat === "toground" || stat === "colgain") low = undefined;
    else if (stat === "base") [high, low] = [pins[1], undefined];
    else if (stat === "emitter") [high, low] = [pins[2], undefined];
    else low = pins[2];
  }
  if (result.type === "op") return result.terminals[high!] - (low ? result.terminals[low] : 0);
  if (result.type === "tran") {
    const a = result.nodes[result.pins[high!]];
    const b = low ? result.nodes[result.pins[low]] : undefined;
    return b ? a.map((v, i) => v - b[i]) : a;
  }
  const a = result.nodes[result.pins[high!]];
  const b = low ? result.nodes[result.pins[low]] : undefined;
  return a.re.map((re, i) => ({ re: re - (b?.re[i] ?? 0), im: a.im[i] - (b?.im[i] ?? 0) }));
}

export function measure(circuit: Circuit, result: SimulationResult, spec: Measure): number {
  const stat = spec.stat;
  const y = signal(circuit, result, spec.part, spec.quantity, stat);
  if (result.type === "op") return y as number;
  const x = result.x;
  if (result.type === "tran") {
    const v = y as number[];
    const at = spec.at!;
    if (stat === "at") return interpolate(x, v, at);
    if (stat === "rise" || stat === "fall")
      return edgeTime(x, v, signal(circuit, result, spec.over!, "voltage") as number[], stat === "rise");
    if (stat === "triprise" || stat === "tripfall")
      return tripLevel(v, signal(circuit, result, spec.over!, "voltage") as number[], stat === "triprise");
    const reading: Record<string, () => number> = {
      peak: () => max(v.map(Math.abs)),
      max: () => max(v),
      min: () => min(v),
      negmin: () => Math.max(0, -min(v)),
      negmean: () => -average(x, v),
      pp: () => max(v) - min(v),
      oscfreq: () => crossingFrequency(x, v),
      pulse: () => pulseWidth(x, v),
      oscperiod: () => steadyPeriod(x, v),
      mean: () => average(x, v),
      rms: () => Math.sqrt(average(x, v, 2)),
      acrms: () => Math.sqrt(average(x, v, 2) - average(x, v) ** 2),
      rectmean: () => rectifiedAverage(x, v),
    };
    return reading[stat!]();
  }

  // AC: relative to the swept source, or to the part named by "over".
  if (circuit.analysis.type !== "ac") throw new Error("Not an AC sweep");
  const phasors = y as Complex[];
  const at = spec.at!;
  const atPoint = (values: Complex[]): Complex => ({
    re: interpolate(x, values.map((z) => z.re), at),
    im: interpolate(x, values.map((z) => z.im), at),
  });
  const other = (id: string, quantity: string) => signal(circuit, result, id, quantity) as Complex[];
  if (stat === "ratio") return size(divide(atPoint(phasors), atPoint(other(spec.over!, "current"))));
  if (stat === "resistance") return size(divide(atPoint(other(spec.over!, "voltage")), atPoint(phasors)));
  const reference = spec.over ? other(spec.over, spec.overQuantity ?? "voltage") : other(circuit.analysis.source, "voltage");
  const ratio = phasors.map((v, i) => divide(v, reference[i]));
  const gain = ratio.map(size);
  if (stat === "bandwidth" || stat === "q") {
    const found = band(x, gain);
    return stat === "q" ? found.frequency / found.width : found.width;
  }
  if (stat === "peakfreq" || stat === "peakgain" || stat === "peakpp") {
    let top = 0;
    for (let i = 1; i < gain.length; i++) if (gain[i] > gain[top]) top = i;
    return stat === "peakfreq" ? x[top] : stat === "peakgain" ? gain[top] : gain[top] * (spec.input ?? 1);
  }
  if (stat === "lowcut" || stat === "highcut") return cutoff(x, gain, at, stat === "lowcut" ? -1 : 1);
  const value = atPoint(ratio);
  const degrees = (Math.atan2(value.im, value.re) * 180) / Math.PI;
  const reading: Record<string, () => number> = {
    gain: () => size(value) * (spec.input ?? 1),
    colgain: () => size(value),
    cmrr: () => size(value), // divided into the other source's gain by read()
    db: () => 20 * Math.log10(size(value)),
    pp: () => size(value) * spec.input!,
    phase: () => degrees,
    delay: () => degrees / 360 / at,
    impedance: () => 1 / size(value),
  };
  return reading[stat!]();
}

/** A copy of the circuit with the part values or models a reading asks for. */
function withSet(circuit: Circuit, set: Expected["set"] = {}): Circuit {
  return {
    ...circuit,
    parts: circuit.parts.map((p) => {
      const value = set[p.id];
      if (value === undefined) return p;
      return { ...p, [typeof value === "string" ? "model" : "value"]: value } as typeof p;
    }),
  };
}

/** What the simulator gives for one calculated value of a setup. */
export async function read(setup: Setup, expected: Expected, simulate: Simulate): Promise<number> {
  let circuit = withSet(setup.circuit, expected.set);
  let setting: number | undefined;
  if (expected.adjust) {
    // Vary one value, as a student would, until a meter reads the target.
    const { part, until } = expected.adjust;
    const reading = async (value: number) => {
      const trial: Circuit = { ...withSet(circuit, { [part]: value }), analysis: { type: "op" } };
      return measure(trial, await simulate(trial), until) - until.value;
    };
    let { low, high } = expected.adjust;
    let [atLow, atHigh] = [await reading(low), await reading(high)];
    if (atLow * atHigh > 0) throw new Error(`${part} cannot reach the target`);
    setting = atLow === 0 ? low : high;
    let gap = atLow === 0 ? 0 : atHigh;
    let side = 0;
    // False position, halving the stale end so that a bent curve cannot stall it.
    for (let i = 0; i < 40 && Math.abs(gap) > 1e-3 * Math.abs(until.value); i++) {
      setting = high - (atHigh * (high - low)) / (atHigh - atLow);
      gap = await reading(setting);
      if (gap * atHigh > 0) {
        [high, atHigh] = [setting, gap];
        if (side === 1) atLow /= 2;
        side = 1;
      } else {
        [low, atLow] = [setting, gap];
        if (side === -1) atHigh /= 2;
        side = -1;
      }
    }
    circuit = withSet(circuit, { [part]: setting });
  }
  if (expected.analysis) circuit = { ...circuit, analysis: expected.analysis };
  const spec = expected.measure;
  if (spec.stat === "setting") return setting!;
  const value = measure(circuit, await simulate(circuit), spec);
  if (spec.stat === "cmrr" && circuit.analysis.type === "ac") {
    const other: Circuit = { ...circuit, analysis: { ...circuit.analysis, source: spec.against! } };
    return measure(other, await simulate(other), spec) / value;
  }
  return value;
}

/** How far the simulator is from the calculated value, as a share of it. */
export function gapOf(expected: Expected, actual: number): number {
  let gap = actual - expected.value;
  if (expected.unit === "°") gap = ((((gap + 180) % 360) + 360) % 360) - 180;
  return Math.abs(gap);
}

/** Whether the two differ by more than 5% (or 5°, or 5% as a ratio for decibels). */
export function differs(expected: Expected, actual: number): boolean {
  const gap = gapOf(expected, actual);
  if (expected.measure.stat === "db") return gap > 20 * Math.log10(1.05);
  if (expected.unit === "°") return gap > 5;
  // Nothing is a percentage of zero: there, only more than rounding counts.
  if (expected.value === 0) return gap > (expected.tolerance ?? 1e-9);
  return gap > 0.05 * Math.abs(expected.value);
}
