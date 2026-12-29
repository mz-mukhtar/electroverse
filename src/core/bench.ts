import { TERMINALS, type Circuit, type Part, type PartType, type SimulationResult, type Terminal } from "./circuit";
import { format } from "./units";

const PREFIX: Record<PartType, string> = {
  resistor: "R", vsource: "V", ammeter: "A", voltmeter: "VM", ground: "GND",
};

export function newPart(type: PartType, taken: Iterable<string>): Part {
  const ids = new Set(taken);
  let n = 1;
  while (ids.has(`${PREFIX[type]}${n}`)) n++;
  const id = `${PREFIX[type]}${n}`;
  if (type === "resistor") return { id, type, value: 1000 };
  if (type === "vsource") return { id, type, value: 5 };
  return { id, type };
}

/** The parts of a React Flow edge that describe a wire. */
export interface Link {
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export function toCircuit(parts: Part[], links: Link[]): Circuit {
  const end = (part: string, terminal: string) => ({ part, terminal }) as Terminal;
  return {
    parts,
    wires: links.map((l) => ({
      from: end(l.source, l.sourceHandle!),
      to: end(l.target, l.targetHandle!),
    })),
    analysis: { type: "op" },
  };
}

/** What a part shows after a run: meters their reading, resistors V and I. */
export function reading(part: Part, result: SimulationResult): string | undefined {
  if (part.type === "ground") return undefined;
  const [a, b] = TERMINALS[part.type];
  const voltage = result.terminals[`${part.id}.${a}`] - result.terminals[`${part.id}.${b}`];
  const current = result.currents[`${part.id}.${a}`];
  if (part.type === "voltmeter") return format(voltage, "V");
  if (part.type === "ammeter") return format(current, "A");
  return `${format(voltage, "V")}, ${format(current, "A")}`;
}
