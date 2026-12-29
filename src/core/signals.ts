// Turns a result into the traces that meters and plots show.

import { TERMINALS, type AcResult, type Part, type TranResult } from "./circuit";

export interface Signal {
  name: string; // "V(R1)", "I(R1)", "V(Q1 CE)"
  part: string;
  unit: "V" | "A";
  /** For a voltage: from this terminal to `low` (ground if absent). For a current: into it. */
  high: string;
  low?: string;
}

/** What can be measured on a part, whether or not a result reports it. */
export function probesOf(part: Part): Signal[] {
  const { id } = part;
  const volts = (label: string, high: string, low?: string): Signal => ({
    name: `V(${label})`, part: id, unit: "V", high: `${id}.${high}`, low: low && `${id}.${low}`,
  });
  const amps = (label: string, high: string): Signal => ({ name: `I(${label})`, part: id, unit: "A", high: `${id}.${high}` });
  if (part.type === "ground") return [];
  if (part.type === "bjt")
    return [volts(`${id} CE`, "c", "e"), volts(`${id} BE`, "b", "e"),
            amps(`${id} C`, "c"), amps(`${id} B`, "b"), amps(`${id} E`, "e")];
  if (part.type === "opamp" || part.type === "timer555" || part.type === "nand") return [volts(`${id} out`, "out")];
  const [a, b] = TERMINALS[part.type];
  return [volts(id, a, b), amps(id, a)];
}

/** Every voltage and current that can be plotted from this result. */
export function signalsOf(parts: Part[], result: TranResult | AcResult): Signal[] {
  return parts.flatMap(probesOf).filter((s) =>
    s.unit === "A" ? s.high in result.currents : s.high in result.pins && (!s.low || s.low in result.pins));
}

export function samples(signal: Signal, result: TranResult): number[] {
  if (signal.unit === "A") return result.currents[signal.high];
  const high = result.nodes[result.pins[signal.high]];
  if (!signal.low) return high;
  const low = result.nodes[result.pins[signal.low]];
  return high.map((v, i) => v - low[i]);
}

export function phasors(signal: Signal, result: AcResult): { re: number; im: number }[] {
  if (signal.unit === "A") {
    const current = result.currents[signal.high];
    return current.re.map((re, i) => ({ re, im: current.im[i] }));
  }
  const high = result.nodes[result.pins[signal.high]];
  const low = signal.low ? result.nodes[result.pins[signal.low]] : undefined;
  return high.re.map((re, i) => ({ re: re - (low?.re[i] ?? 0), im: high.im[i] - (low?.im[i] ?? 0) }));
}

/** Time-weighted figures, correct for any spacing of the samples. */
export function stats(x: number[], y: number[]) {
  let area = 0;
  let square = 0;
  for (let i = 1; i < x.length; i++) {
    const dx = x[i] - x[i - 1];
    area += ((y[i] + y[i - 1]) / 2) * dx;
    // Exact for a straight line between the two samples.
    square += ((y[i] * y[i] + y[i] * y[i - 1] + y[i - 1] * y[i - 1]) / 3) * dx;
  }
  const span = x[x.length - 1] - x[0] || 1;
  const max = y.reduce((m, v) => Math.max(m, v), -Infinity);
  const min = y.reduce((m, v) => Math.min(m, v), Infinity);
  return { max, min, pp: max - min, mean: area / span, rms: Math.sqrt(square / span) };
}
