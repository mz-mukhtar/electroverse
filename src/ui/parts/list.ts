// The components and equipment, and which experiments use each. "Used in" is
// worked out from the experiment data.

import type { PartType } from "../../core/circuit";
import type { Experiment, Setup } from "../../core/experiment";
import dac from "../../labs/digital/dac.json";
import discrete from "../../labs/digital/discrete.json";
import { LABS } from "../catalogue";

export interface Item {
  id: string;
  name: string;
  kind: "component" | "equipment";
  /** Its symbol on a circuit diagram. */
  symbol?: PartType;
  /** Whether a circuit, as the experiment opens it, needs this. */
  uses: (setup: Setup) => boolean;
}

const has = (...types: PartType[]) => (setup: Setup) => setup.circuit.parts.some((p) => types.includes(p.type));

const component = (id: string, name: string, symbol: PartType): Item =>
  ({ id, name, symbol, kind: "component", uses: has(symbol) });
const equipment = (id: string, name: string, uses: Item["uses"]): Item => ({ id, name, kind: "equipment", uses });

export const ITEMS: Item[] = [
  component("resistor", "Resistor", "resistor"),
  component("capacitor", "Capacitor", "capacitor"),
  component("inductor", "Inductor", "inductor"),
  component("diode", "Diode", "diode"),
  component("zener", "Zener diode", "zener"),
  component("transistor", "Transistor", "bjt"),
  component("op-amp", "Op-amp", "opamp"),
  // Any circuit with something to plug in can be built on a breadboard.
  equipment("breadboard", "Breadboard", (s) => s.circuit.parts.some((p) => p.type !== "ground")),
  equipment("power-supply", "DC power supply", has("vsource", "step")),
  equipment("multimeter", "Multimeter", has("voltmeter", "ammeter")),
  equipment("function-generator", "Function generator", has("sine", "square", "triangle")),
  equipment("oscilloscope", "Oscilloscope", (s) => s.circuit.analysis.type === "tran"),
];

/** Every experiment with circuits, by its id. V-1 and V-3 keep theirs in data files of their own. */
function circuits(): { lab: string; id: string; title: string; setups: Setup[] }[] {
  const own = { "V-1": discrete as unknown as Experiment, "V-3": dac as unknown as Experiment };
  return LABS.flatMap((lab) => lab.experiments.flatMap((e) => {
    const setups = "setups" in e ? (e as Experiment).setups : own[e.id as keyof typeof own]?.setups;
    return setups && !e.coming ? [{ lab: lab.id, id: e.id, title: e.title, setups }] : [];
  }));
}

export const usedIn = (item: Item) => circuits()
  .filter((e) => e.setups.some(item.uses))
  .map(({ lab, id, title }) => ({ lab, id, code: title.split(":")[0] }));
