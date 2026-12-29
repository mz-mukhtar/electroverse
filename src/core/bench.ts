import { TERMINALS, type Analysis, type Circuit, type Part, type SimulationResult } from "./circuit";
import { samples, stats } from "./signals";
import { format } from "./units";

/** The parts of a React Flow edge that describe a wire. */
export interface Link {
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export function toCircuit(parts: Part[], links: Link[], analysis: Analysis = { type: "op" }): Circuit {
  return {
    parts,
    wires: links.map((l) => ({
      from: { part: l.source, terminal: l.sourceHandle! },
      to: { part: l.target, terminal: l.targetHandle! },
    })),
    analysis,
  };
}

/**
 * What a part shows on the bench. DC: meter readings, and V and I elsewhere.
 * Transient: meters show the rms and mean of the recording. AC: see the plot.
 */
export function reading(part: Part, result: SimulationResult): string | undefined {
  if (part.type === "ground" || result.type === "ac") return undefined;
  if (result.type === "tran") {
    if (part.type !== "voltmeter" && part.type !== "ammeter") return undefined;
    const unit = part.type === "voltmeter" ? "V" : "A";
    const { rms, mean } = stats(result.x, samples(part, unit, result));
    return `rms ${format(rms, unit)}, mean ${format(mean, unit)}`;
  }
  const [a, b] = TERMINALS[part.type];
  const voltage = result.terminals[`${part.id}.${a}`] - result.terminals[`${part.id}.${b}`];
  const current = result.currents[`${part.id}.${a}`];
  if (part.type === "voltmeter") return format(voltage, "V");
  if (part.type === "ammeter") return format(current, "A");
  return `${format(voltage, "V")}, ${format(current, "A")}`;
}
