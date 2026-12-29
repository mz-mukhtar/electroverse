// Turns a result into the traces that meters and plots show.

import { TERMINALS, type AcResult, type Part, type TranResult } from "./circuit";

export interface Signal {
  name: string; // "V(R1)" or "I(R1)"
  part: string;
  unit: "V" | "A";
}

/** Every voltage and current that can be plotted for this circuit. */
export function signalsOf(parts: Part[], result: TranResult | AcResult): Signal[] {
  return parts.flatMap((part): Signal[] => {
    if (part.type === "ground") return [];
    const [a] = TERMINALS[part.type];
    if (!(`${part.id}.${a}` in result.pins)) return [];
    const voltage: Signal = { name: `V(${part.id})`, part: part.id, unit: "V" };
    const current: Signal = { name: `I(${part.id})`, part: part.id, unit: "A" };
    return `${part.id}.${a}` in result.currents ? [voltage, current] : [voltage];
  });
}

function pins(part: Part): [string, string] {
  const [a, b] = TERMINALS[part.type];
  return [`${part.id}.${a}`, `${part.id}.${b}`];
}

/** Voltage from the first terminal to the second, or current into the first. */
export function samples(part: Part, unit: "V" | "A", result: TranResult): number[] {
  const [a, b] = pins(part);
  if (unit === "A") return result.currents[a];
  const high = result.nodes[result.pins[a]];
  const low = result.nodes[result.pins[b]];
  return high.map((v, i) => v - low[i]);
}

export function phasors(part: Part, unit: "V" | "A", result: AcResult): { re: number; im: number }[] {
  const [a, b] = pins(part);
  if (unit === "A") {
    const current = result.currents[a];
    return current.re.map((re, i) => ({ re, im: current.im[i] }));
  }
  const high = result.nodes[result.pins[a]];
  const low = result.nodes[result.pins[b]];
  return high.re.map((re, i) => ({ re: re - low.re[i], im: high.im[i] - low.im[i] }));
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
