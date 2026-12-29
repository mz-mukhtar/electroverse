import type { Analysis, Circuit, Part, SimulationResult } from "./circuit";
import { probesOf, samples, stats, type Signal } from "./signals";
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
  const probes = probesOf(part);
  if (result.type === "tran") {
    if (part.type !== "voltmeter" && part.type !== "ammeter") return undefined;
    const signal = probes[part.type === "voltmeter" ? 0 : 1];
    const { rms, mean } = stats(result.x, samples(signal, result));
    return `rms ${format(rms, signal.unit)}, mean ${format(mean, signal.unit)}`;
  }
  const volts = (s: Signal) => format(result.terminals[s.high] - (s.low ? result.terminals[s.low] : 0), "V");
  const amps = (s: Signal) => format(result.currents[s.high], "A");
  if (part.type === "voltmeter") return volts(probes[0]);
  if (part.type === "ammeter") return amps(probes[1]);
  if (part.type === "opamp" || part.type === "timer555" || part.type === "nand") return `out ${volts(probes[0])}`;
  if (part.type === "bjt") return `CE ${volts(probes[0])}, C ${amps(probes[2])}`;
  return `${volts(probes[0])}, ${amps(probes[1])}`;
}
