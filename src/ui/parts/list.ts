// The components and equipment, and which experiments use each. "Used in" is
// worked out from the experiment data, or, for what is not on the bench, from
// the experiments whose manual has it.

import type { PartType } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { LABS } from "../catalogue";
import { circuits } from "../setups";
import type { DrawingName } from "./Drawing";

export interface Item {
  id: string;
  name: string;
  kind: "component" | "equipment";
  /** The small heading it is under in the list. */
  group: string;
  /** Its symbol on a circuit diagram: the bench's, or one drawn for the page. */
  symbol?: PartType;
  drawing?: DrawingName;
  /** For equipment with no circuit symbol: a picture of it, in the list only. */
  icon?: DrawingName;
  /** Whether a circuit, as the experiment opens it, needs this. */
  uses?: (setup: Setup) => boolean;
  /** Experiments whose manual has it, where the circuit on the bench does not show it. */
  named?: string[];
}

const has = (...types: PartType[]) => (setup: Setup) => setup.circuit.parts.some((p) => types.includes(p.type));

type More = Partial<Pick<Item, "symbol" | "drawing" | "icon" | "uses" | "named">>;
const part = (group: string, id: string, name: string, symbol: PartType, more?: More): Item =>
  ({ id, name, group, symbol, kind: "component", uses: has(symbol), ...more });
/** A component that has no part of its own on the bench. */
const drawn = (group: string, id: string, name: string, drawing: DrawingName, named: string[]): Item =>
  ({ id, name, group, drawing, named, kind: "component" });
const equipment = (group: string, id: string, name: string, more: More): Item => ({ id, name, group, kind: "equipment", ...more });

const PASSIVE = "Resistors, capacitors and coils";
const SEMI = "Diodes and transistors";
const CHIPS = "Integrated circuits";
const LOADS = "Lamps, switches and sound";
const SOURCES = "Build and supply";
const METERS = "Measure";
const WIRING = ["wiring-10", "wiring-11", "wiring-12", "wiring-13"];

export const ITEMS: Item[] = [
  part(PASSIVE, "resistor", "Resistor", "resistor"),
  drawn(PASSIVE, "potentiometer", "Variable resistor (potentiometer)", "potentiometer", ["lab3-3", "lab3-5", "lab3-6"]),
  part(PASSIVE, "capacitor", "Capacitor", "capacitor"),
  part(PASSIVE, "inductor", "Inductor", "inductor"),
  drawn(PASSIVE, "transformer", "Transformer", "transformer", ["lab2-3", "machines-1", "machines-2", "machines-3", "machines-4"]),
  part(SEMI, "diode", "Diode", "diode"),
  part(SEMI, "zener", "Zener diode", "zener"),
  drawn(SEMI, "led", "LED", "led", ["V-1", "V-2", "V-2-timer"]),
  part(SEMI, "transistor", "Transistor", "bjt"),
  part(CHIPS, "op-amp", "Op-amp", "opamp"),
  part(CHIPS, "timer-555", "555 timer", "timer555"),
  part(CHIPS, "nand-gate", "Logic gates (7400 NAND)", "nand", { named: ["V-2"] }),
  drawn(CHIPS, "d-flip-flop", "D flip-flop (7474)", "d-flip-flop", ["V-2"]),
  part(CHIPS, "one-shot", "One-shot (74121)", "oneshot"),
  drawn(CHIPS, "counter", "Binary counter (4029)", "counter", ["V-3"]),
  drawn(LOADS, "lamp", "Lamp and holder", "lamp", WIRING),
  drawn(LOADS, "switch", "Switches", "switch", WIRING),
  drawn(LOADS, "loudspeaker", "Loudspeaker", "loudspeaker", ["lab3-1"]),
  // Any circuit with something to plug in can be built on a breadboard.
  equipment(SOURCES, "breadboard", "Breadboard", { icon: "breadboard", uses: (s) => s.circuit.parts.some((p) => p.type !== "ground") }),
  equipment(SOURCES, "power-supply", "DC power supply", { icon: "power-supply", uses: has("vsource", "step") }),
  equipment(SOURCES, "function-generator", "Function generator", { icon: "function-generator", uses: has("sine", "square", "triangle") }),
  equipment(SOURCES, "decade-box", "Decade resistance box", {
    drawing: "potentiometer",
    named: ["lab1-3", "lab2-3", "lab2-4", "lab2-6", "lab3-1", "lab3-2", "V-2-schmitt", "V-2-timer", "V-2-one-shot"],
  }),
  equipment(METERS, "multimeter", "Multimeter", { icon: "multimeter", uses: has("voltmeter", "ammeter") }),
  equipment(METERS, "ammeter-voltmeter", "Ammeter and voltmeter", { drawing: "ammeter-voltmeter", uses: has("voltmeter", "ammeter") }),
  equipment(METERS, "galvanometer", "Galvanometer", { drawing: "galvanometer", named: ["lab1-3"] }),
  equipment(METERS, "oscilloscope", "Oscilloscope", { icon: "oscilloscope", uses: (s) => s.circuit.analysis.type === "tran" }),
];

export const groupsOf = (kind: Item["kind"]) => [...new Set(ITEMS.filter((i) => i.kind === kind).map((i) => i.group))];

export function usedIn({ uses, named = [] }: Item) {
  const built = uses ? circuits().filter((e) => e.setups.some(uses)).map((e) => e.id) : [];
  return LABS.flatMap((lab) => lab.experiments
    .filter((e) => built.includes(e.id) || named.includes(e.id))
    .map(({ id, title }) => ({ lab: lab.id, id, title })));
}
