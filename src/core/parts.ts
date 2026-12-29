import type { Part, PartType } from "./circuit";

export interface Field {
  key: "value" | "initial" | "delay" | "frequency" | "offset" | "duty";
  label: string;
  unit: string;
}

const PERIODIC: Field[] = [
  { key: "value", label: "amplitude (peak)", unit: "V" },
  { key: "frequency", label: "frequency", unit: "Hz" },
  { key: "offset", label: "offset", unit: "V" },
];

interface Info {
  name: string;
  prefix: string;
  fields: Field[];
  defaults: Record<string, number | string>;
}

export const PARTS: Record<PartType, Info> = {
  resistor: { name: "Resistor", prefix: "R", fields: [{ key: "value", label: "resistance", unit: "Ω" }], defaults: { value: 1000 } },
  capacitor: { name: "Capacitor", prefix: "C", fields: [{ key: "value", label: "capacitance", unit: "F" }], defaults: { value: 1e-6 } },
  inductor: { name: "Inductor", prefix: "L", fields: [{ key: "value", label: "inductance", unit: "H" }], defaults: { value: 1e-3 } },
  vsource: { name: "DC source", prefix: "V", fields: [{ key: "value", label: "voltage", unit: "V" }], defaults: { value: 5 } },
  step: {
    name: "Step source", prefix: "VST",
    fields: [{ key: "value", label: "final", unit: "V" }, { key: "initial", label: "initial", unit: "V" },
             { key: "delay", label: "delay", unit: "s" }],
    defaults: { value: 5 },
  },
  sine: { name: "Sine source", prefix: "VS", fields: PERIODIC, defaults: { value: 5, frequency: 1000 } },
  square: { name: "Square source", prefix: "VSQ", fields: [...PERIODIC, { key: "duty", label: "duty cycle", unit: "%" }], defaults: { value: 5, frequency: 1000 } },
  triangle: { name: "Triangle source", prefix: "VTR", fields: PERIODIC, defaults: { value: 5, frequency: 1000 } },
  ammeter: { name: "Ammeter", prefix: "A", fields: [], defaults: {} },
  voltmeter: { name: "Voltmeter", prefix: "VM", fields: [], defaults: {} },
  diode: { name: "Diode", prefix: "D", fields: [], defaults: { model: "1N4001" } },
  zener: { name: "Zener", prefix: "DZ", fields: [], defaults: { model: "ZENER6V2" } },
  bjt: { name: "Transistor", prefix: "Q", fields: [], defaults: { model: "BC107" } },
  opamp: { name: "Op-amp", prefix: "U", fields: [], defaults: { model: "LM741" } },
  timer555: { name: "555 timer", prefix: "U", fields: [], defaults: { model: "NE555" } },
  nand: { name: "NAND gate", prefix: "U", fields: [], defaults: { model: "SN7400" } },
  oneshot: { name: "74121 one-shot", prefix: "U", fields: [], defaults: { model: "SN74121" } },
  ground: { name: "Ground", prefix: "GND", fields: [], defaults: {} },
};

export function newPart(type: PartType, taken: Iterable<string>): Part {
  const ids = new Set(taken);
  const { prefix, defaults } = PARTS[type];
  let n = 1;
  while (ids.has(`${prefix}${n}`)) n++;
  return { id: `${prefix}${n}`, type, ...defaults } as Part;
}

/** A field's current value; missing optional ones are zero, but a duty cycle is a half. */
export const fieldValue = (part: Part, key: Field["key"]): number =>
  (part as unknown as Record<string, number | undefined>)[key] ?? (key === "duty" ? 50 : 0);
