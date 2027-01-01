// The benches of the three DC machine experiments. The generators are turned at
// rated speed by their prime movers.

import { overload, type Asked, type Options, type PartSpec, type Result, type Row, type Settings } from "./bench";
import {
  busBar, criticalResistance, generator, idling, magnetised, motor, selfExcited, startingCurrent,
  type Excitation, type MotorType,
} from "./dc";
import { SAFETY, type Experiment } from "./experiment";
import { COPPER, DC, DC_PARALLEL, HOT, ROOM } from "./ratings";

const MACHINE: [string, string][] = [
  ["DC machine", `${DC.watts / 1000} kW, compound wound, ${DC.rpm} rpm`],
  ["Rated", `${DC.v} V, ${DC.ia} A armature`],
  ["Field rheostat", `0 to ${DC.rheostat} Ω`],
  ["Room temperature", "25 °C"],
];
const DC_SAFETY = [...SAFETY.machine, "Give a motor its field before its armature, start it through a starter, and never open the field of a running motor."];

const meter = (id: string, label: string, unit: string, digits: number) => ({ id, label, unit, digits });
const supply = (id: string, label: string, unit: string, max: number, step: number, show?: (o: Options) => boolean) =>
  ({ id, label, unit, min: 0, max, step, start: 0, supply: true, show });
const armatureTrip = (ia: number, what = "The armature current") => overload(ia, DC.ia, what);

const cold = (hotValue: number) => (hotValue * (COPPER + ROOM)) / (COPPER + HOT);
const WINDINGS: Record<string, { hot: number; rated: number; name: string }> = {
  armature: { hot: DC.ra, rated: DC.ia, name: "Armature" },
  shunt: { hot: DC.rsh, rated: DC.v / DC.rsh, name: "Shunt field" },
  series: { hot: DC.rse, rated: DC.ia, name: "Series field" },
};

const resistance: PartSpec = {
  id: "resistance",
  label: "Winding resistances",
  options: [{ id: "winding", label: "Winding measured", choices: Object.entries(WINDINGS).map(([id, w]): [string, string] => [id, w.name]) }],
  controls: [
    supply("va", "DC supply", "V", 15, 0.01, (o) => o.winding === "armature"),
    supply("vf", "DC supply", "V", 250, 1, (o) => o.winding === "shunt"),
    supply("vs", "DC supply", "V", 2, 0.001, (o) => o.winding === "series"),
  ],
  meters: [meter("vdc", "DC voltmeter", "V", 3), meter("idc", "DC ammeter", "A", 3)],
  columns: [{ key: "vdc", label: "V (V)" }, { key: "idc", label: "I (A)" }],
  solve: ({ options, values }) => {
    const winding = WINDINGS[options.winding];
    const v = options.winding === "armature" ? values.va : options.winding === "shunt" ? values.vf : values.vs;
    const i = v / cold(winding.hot);
    return { meters: { vdc: v, idc: i }, trip: overload(i, winding.rated, `The current in the ${winding.name.toLowerCase()} winding`) };
  },
  results: [
    { id: "r25", label: "Resistance of this winding at 25 °C (Ω)", expected: ({ options }) => cold(WINDINGS[options.winding].hot), method: "R = V / I." },
    { id: "r75", label: "Resistance of this winding at 75 °C (Ω)", expected: ({ options }) => WINDINGS[options.winding].hot,
      method: "R75 = R25 × (235 + 75) / (235 + 25)." },
  ],
  steps: [
    "Choose the winding and keep the DC supply at zero.",
    "Switch on, raise the supply until a good part of the winding's rated current flows, and record two or three readings.",
    "Work out V / I, correct it to 75 °C, and do the other windings.",
  ],
};

const occ: PartSpec = {
  id: "occ",
  label: "Open-circuit characteristic",
  controls: [supply("if", "Field current, from a separate supply", "A", 2, 0.01)],
  meters: [meter("ifm", "Field ammeter", "A", 3), meter("ea", "Armature voltmeter (open circuit)", "V", 1)],
  columns: [{ key: "ifm", label: "If (A)" }, { key: "ea", label: "Ea (V)" }, { key: "branch", label: "Field" }],
  // The iron remembers the highest field it has had.
  track: ({ values, memory }) => ({ ...memory, top: Math.max(memory.top ?? 0, values.if) }),
  solve: ({ values, memory }) => {
    const top = Math.max(memory.top ?? 0, values.if);
    const falling = values.if < top;
    return {
      meters: { ifm: values.if, ea: magnetised(values.if, top) - DC.brush },
      row: { branch: falling ? "falling" : "rising" },
      note: falling ? "On the way down the iron keeps some of its magnetism: this is the upper branch." : undefined,
    };
  },
  graphs: [{ title: "Magnetisation curve", x: { key: "ifm", label: "If (A)" }, y: [
    { key: "up", label: "rising", of: (d) => (d.branch === "rising" ? Number(d.ea) : NaN) },
    { key: "down", label: "falling", of: (d) => (d.branch === "falling" ? Number(d.ea) : NaN) },
  ] }],
  results: [
    { id: "residual", label: "Voltage with no field current, after the field has been raised and brought back down (V)",
      expected: () => magnetised(0, 1) - DC.brush, method: "Raise the field to 1.2 times rated voltage, bring it back to zero and read the voltmeter." },
    { id: "critical", label: "Critical field-circuit resistance at this speed (Ω)", tolerance: 0.1, expected: () => criticalResistance(),
      method: "The slope of the straight part of the curve where it starts: draw the tangent and take ΔE / ΔIf." },
  ],
  steps: [
    "The generator is driven at rated speed with its terminals open. With the field supply at zero, switch on.",
    `Raise the field current in steps, recording each time, until the voltage is about ${Math.round(DC.v * 1.2)} V. Move it one way only.`,
    "Bring the field current down again in steps to zero, recording. Plot both branches.",
  ],
};

const loadChar: PartSpec = {
  id: "load",
  label: "Load characteristic (constant armature current)",
  controls: [
    supply("if", "Field current, from a separate supply", "A", 2, 0.01),
    { id: "ia", label: "Armature current, set by the load resistor", unit: "A", min: 0, max: 12, step: 0.1, start: 0 },
  ],
  meters: [meter("ifm", "Field ammeter", "A", 3), meter("v", "Voltmeter", "V", 1), meter("iam", "Armature ammeter", "A", 2)],
  columns: [{ key: "ifm", label: "If (A)" }, { key: "v", label: "V (V)" }, { key: "iam", label: "Ia (A)" }],
  track: ({ values, memory }) => ({ ...memory, top: Math.max(memory.top ?? 0, values.if) }),
  solve: ({ values, memory }) => {
    const now = generator({ excitation: "separate", field: values.if, top: Math.max(memory.top ?? 0, values.if), il: values.ia });
    return { meters: { ifm: values.if, v: now.v, iam: now.ia }, trip: armatureTrip(now.ia) };
  },
  graphs: [{ title: "Terminal voltage against field current", x: { key: "ifm", label: "If (A)" }, y: [{ key: "v", label: "V (V)" }] }],
  results: [
    { id: "drop", label: "Voltage lost in the armature resistance and the brushes at rated current (V)", expected: () => DC.ia * DC.ra + DC.brush,
      method: `Ia Ra + ${DC.brush} V for the brushes, with Ra at 75 °C.` },
    { id: "ar", label: "Field current that armature reaction cancels at rated armature current (A)", tolerance: 0.1, expected: () => DC.reaction * DC.ia,
      method: "Add the drop to a load reading and find the field current on the open-circuit curve that gives that voltage. The difference from the actual field current is the armature reaction." },
  ],
  steps: [
    "With the field at zero, switch on. Raise the field until the voltage is a little above rated, then load to the chosen armature current.",
    "Bring the field current down in steps, keeping the armature current the same, and record until the voltage is about 40 % of rated.",
    "Plot the voltage against field current beside the open-circuit curve.",
  ],
};

const EXCITATIONS: [Excitation, string][] = [
  ["separate", "Separately excited"], ["shunt", "Shunt"], ["series", "Series"], ["cumulative", "Compound, cumulative"], ["differential", "Compound, differential"],
];
const ofExcitation = (o: Options) => o.excitation as Excitation;
const compound = (o: Options) => o.excitation === "cumulative" || o.excitation === "differential";
const self = (o: Options) => selfExcited(ofExcitation(o));
const separate = (o: Options) => o.excitation === "separate";

const generating = ({ options, values }: Settings) => generator({
  excitation: ofExcitation(options), il: values.il, field: values.if ?? 0, rf: DC.rsh + (values.rh ?? 0),
  short: options.shunt === "short", reversed: options.leads === "reversed",
});

const LOAD_CONTROL = supply("il", "Load current, set by the load resistor", "A", 12, 0.1);
const FIELD_CONTROLS = [
  supply("if", "Field current, from a separate supply", "A", 2, 0.001, separate),
  { id: "rh", label: "Field rheostat", unit: "Ω", min: 0, max: DC.rheostat, step: 1, start: DC.rheostat, show: self },
];
const VOLTS = meter("v", "Terminal voltmeter", "V", 2);
const generatorMeters = [VOLTS, meter("ilm", "Load ammeter", "A", 2), meter("ifm", "Field ammeter", "A", 3), meter("iam", "Armature current", "A", 2)];
const solveGenerator = (s: Settings) => {
  const now = generating(s);
  const unbuilt = self(s.options) && !now.built;
  return {
    meters: { v: now.v, ilm: now.il, ifm: s.options.excitation === "series" ? now.il : now.if, iam: now.ia },
    row: self(s.options) ? { rf: DC.rsh + s.values.rh } : undefined,
    trip: armatureTrip(now.ia),
    note: unbuilt
      ? s.options.leads === "reversed"
        ? "The voltage has not built up: the field is connected the wrong way round and opposes the residual magnetism."
        : `The voltage has not built up: the field circuit is above the critical resistance of about ${Math.round(criticalResistance())} Ω. Reduce the rheostat.`
      : s.options.excitation === "series" ? "The series curve is low because it uses the compound machine's series winding of few turns." : undefined,
  };
};

const noLoadRow = (rows: Row[]) => rows.find((r) => Number(r.data.ilm) === 0 && Number(r.data.v) > 20);

const external: PartSpec = {
  id: "external",
  label: "External characteristic",
  options: [
    { id: "excitation", label: "Excitation", choices: EXCITATIONS },
    { id: "shunt", label: "Shunt field taken", choices: [["long", "Long shunt: across the terminals"], ["short", "Short shunt: across the armature"]], show: compound },
    { id: "leads", label: "Shunt field leads", choices: [["right", "The right way"], ["reversed", "Reversed"]], show: self },
  ],
  controls: [...FIELD_CONTROLS, LOAD_CONTROL],
  meters: generatorMeters,
  columns: [{ key: "ilm", label: "IL (A)" }, { key: "v", label: "V (V)" }, { key: "ifm", label: "If (A)" }, { key: "iam", label: "Ia (A)" }, { key: "rf", label: "Rf (Ω)" }],
  solve: solveGenerator,
  graphs: [{ title: "External characteristic", x: { key: "ilm", label: "IL (A)" }, y: [{ key: "v", label: "V (V)" }] }],
  results: [
    { id: "reg", label: "Voltage regulation at the chosen reading, against your reading with no load (%)", perRow: true, absolute: 0.1,
      show: (o) => o.excitation !== "series",
      expected: ({ row, rows }: Asked) => {
        const none = noLoadRow(rows);
        return none && row && Number(row.data.v) > 0 ? (100 * (Number(none.data.v) - Number(row.data.v))) / Number(row.data.v) : undefined;
      }, method: "Regulation = (V with no load − V on load) / V on load. Take a reading with no load first." },
    { id: "critical", label: "Critical field-circuit resistance (Ω)", tolerance: 0.1, show: self, expected: () => criticalResistance(),
      method: "With no load, raise the rheostat until the voltage collapses: the field circuit is then the winding and the rheostat together." },
  ],
  steps: [
    "Choose the excitation. The load must be off and a separate field supply at zero before you switch on.",
    `Separately excited: set the field current to ${DC.fieldRated} A, which gives ${DC.v} V. Self-excited: set the rheostat to ${DC.fieldCircuit - DC.rsh} Ω.`,
    "Record with no load, then at 3, 6 and 9 A, and plot the terminal voltage against load current. Leave the field as it is.",
  ],
};

/** The voltage a self-excited machine can still hold at full load. */
const SELF_HELD = 200;

const regulationChar: PartSpec = {
  id: "regulation",
  label: "Regulation characteristic (constant voltage)",
  options: [{ id: "excitation", label: "Excitation", choices: EXCITATIONS.filter(([e]) => e === "separate" || e === "shunt" || e === "cumulative") }],
  controls: [...FIELD_CONTROLS, LOAD_CONTROL],
  meters: generatorMeters.slice(0, 3),
  columns: [{ key: "ilm", label: "IL (A)" }, { key: "ifm", label: "If (A)" }, { key: "v", label: "V (V)" }],
  solve: solveGenerator,
  graphs: [{ title: "Field current against load current", x: { key: "ilm", label: "IL (A)" }, y: [{ key: "ifm", label: "If (A)" }] }],
  results: [
    { id: "if9", label: `Field current that keeps the constant voltage at ${DC.ia} A load: ${DC.v} V separately excited, ${SELF_HELD} V self-excited (A)`,
      expected: ({ options }) => fieldFor(ofExcitation(options), options.excitation === "separate" ? DC.v : SELF_HELD, DC.ia),
      method: "At full load, adjust the field until the voltmeter reads the chosen voltage again, and read the field ammeter." },
  ],
  steps: [
    `Choose the excitation, switch on, and set the field for ${DC.v} V with no load, or ${SELF_HELD} V if self-excited: with its rheostat right out a shunt machine cannot give ${DC.v} V at full load.`,
    "Raise the load in steps. At each, adjust the field until the voltage is back where it was, and record.",
    "Plot the field current against load current.",
  ],
};

/** The field current that holds `v` at a load, found on the model. */
export function fieldFor(excitation: Excitation, v: number, il: number): number {
  let low = 0, high = 1;
  // The share of the way from no field to the most: field current, or rheostat taken out.
  const at = (share: number) => (excitation === "separate"
    ? generator({ excitation, il, field: 2 * share })
    : generator({ excitation, il, rf: DC.rsh + DC.rheostat * (1 - share) }));
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (at(middle).v < v) low = middle;
    else high = middle;
  }
  return excitation === "separate" ? 2 * low : at(low).if;
}

// Parallel operation.

const LOAD = 25;
const bus = (s: Settings) => busBar({
  e1: s.values.e1, e2: s.values.e2, reversed: s.options.polarity === "reversed",
  sw1: !!s.toggles.sw1, sw2: !!s.toggles.sw2, load: s.toggles.sw3 ? s.values.rl : undefined,
});
const E = DC_PARALLEL.emf;
const shared = (e2: number, load?: number) => busBar({ e1: E, e2, reversed: false, sw1: true, sw2: true, load });

const parallelPart: PartSpec = {
  id: "parallel",
  label: "Two generators on one bus",
  options: [{ id: "polarity", label: "G2's leads to the bus", choices: [["right", "The right way"], ["reversed", "Crossed over"]] }],
  controls: [
    supply("e1", "G1 field rheostat (sets its EMF E1)", "V", 250, 0.1),
    supply("e2", "G2 field rheostat (sets its EMF E2)", "V", 250, 0.1),
    { id: "rl", label: "Load resistance", unit: "Ω", min: 15, max: 200, step: 0.5, start: LOAD },
  ],
  toggles: [
    { id: "sw1", open: "SW1 open (G1)", closed: "SW1 closed (G1)" },
    { id: "sw2", open: "SW2 open (G2)", closed: "SW2 closed (G2)" },
    { id: "sw3", open: "Load switch open", closed: "Load switch closed" },
  ],
  meters: [
    meter("v", "Bus voltmeter", "V", 1), meter("v2", "G2 terminal voltmeter", "V", 1), meter("vsw", "Voltmeter across SW2", "V", 1),
    meter("i1", "Ammeter of G1", "A", 2), meter("i2", "Ammeter of G2", "A", 2), meter("il", "Load ammeter", "A", 2),
  ],
  columns: [{ key: "sw1", label: "SW1" }, { key: "sw2", label: "SW2" }, { key: "v", label: "Bus (V)" }, { key: "vsw", label: "Across SW2 (V)" },
    { key: "i1", label: "I1 (A)" }, { key: "i2", label: "I2 (A)" }, { key: "il", label: "IL (A)" }],
  interlock: ({ toggles }) =>
    toggles.sw1 || toggles.sw2 || toggles.sw3
      ? { code: "switches-open", text: "Open SW1, SW2 and the load switch before you start the prime movers." } : undefined,
  solve: (s) => {
    const at = bus(s);
    const most = Math.max(Math.abs(at.i1), Math.abs(at.i2));
    const trip = s.options.polarity === "reversed" && s.toggles.sw1 && s.toggles.sw2 && most > DC.ia * 1.25
      ? {
        code: "parallel-polarity",
        text: `G2's leads are crossed, so its voltage added to G1's instead of opposing it. A current of about ${Math.round(most)} A ` +
          "flowed round the two armatures and the breaker opened. Put the leads right, and check that the voltmeter across SW2 reads nearly zero before closing it.",
      }
      : armatureTrip(most, "A generator's current");
    return {
      meters: { v: at.v, v2: at.v2, vsw: at.sw, i1: at.i1, i2: at.i2, il: at.il },
      trip,
      note: s.toggles.sw1 && s.toggles.sw2 && at.i1 * at.i2 < -0.01 ? "One generator is driving current into the other: it is running as a motor." : undefined,
    };
  },
  graphs: [{ title: "Load sharing", x: { key: "il", label: "IL (A)" }, y: [{ key: "i1", label: "I1 (A)" }, { key: "i2", label: "I2 (A)" }] }],
  results: [
    { id: "i1", label: `I1 with E1 = E2 = ${E} V and a ${LOAD} Ω load (A)`, expected: () => shared(E, LOAD).i1, method: "V = E1 − I1 R1 = E2 − I2 R2 and V = (I1 + I2) R_L." },
    { id: "i2", label: `I2 with E1 = E2 = ${E} V and a ${LOAD} Ω load (A)`, expected: () => shared(E, LOAD).i2, method: "V = E1 − I1 R1 = E2 − I2 R2 and V = (I1 + I2) R_L." },
    { id: "circ", label: `Circulating current with E1 = ${E} V, E2 = ${E - 10} V and no load (A)`, expected: () => shared(E - 10).i1,
      method: "I = (E1 − E2) / (R1 + R2)." },
    { id: "float", label: `EMF of G2 at which G1 floats, with E1 = ${E} V and a ${LOAD} Ω load (V)`, expected: () => E * (1 + DC_PARALLEL.r2 / LOAD),
      method: "G1 floats when the bus voltage equals E1. Then G2 supplies all of it: E2 = E1 + (E1 / R_L) R2." },
  ],
  steps: [
    `With all switches open and both EMFs at zero, switch on. Raise E1 to ${E} V and close SW1: G1 feeds the bus.`,
    "Raise E2 to the bus voltage. The voltmeter across SW2 reads nearly zero when the voltages and polarities match. Close SW2: G2 floats.",
    "Close the load switch, then raise E2 and lower E1 to move the load to G2, recording I1 and I2.",
    "When G1 floats, open SW1 to take it off the bus.",
  ],
};

// The motor.

const STARTER_MAX = 20;
const starterOf = (s: Settings) => (s.options.starter === "none" ? 0 : s.values.rs);
const speedMeter = meter("speed", "Tachometer", "rpm", 1);

const startPart: PartSpec = {
  id: "starting",
  label: "Starting",
  options: [{ id: "starter", label: "Starting method", choices: [["rheostat", "Through a starting rheostat"], ["none", "Straight onto the supply"]] }],
  controls: [
    { id: "rs", label: "Starter resistance in the armature circuit", unit: "Ω", min: 0, max: STARTER_MAX, step: 0.1, start: STARTER_MAX, show: (o) => o.starter === "rheostat" },
    { id: "if", label: "Field current, set by the field rheostat", unit: "A", min: 0.3, max: 1.2, step: 0.001, start: DC.fieldMotor },
  ],
  meters: [
    meter("istart", "Armature current at the instant of switching on", "A", 1), meter("iam", "Armature ammeter now", "A", 2),
    meter("ifm", "Field ammeter", "A", 3), speedMeter,
  ],
  columns: [{ key: "first", label: "Starter at switch-on (Ω)" }, { key: "istart", label: "Starting I (A)" }, { key: "rs", label: "Starter now (Ω)" },
    { key: "iam", label: "Ia (A)" }, { key: "speed", label: "Speed (rpm)" }],
  start: (s) => ({ first: starterOf(s) }),
  solve: (s) => {
    const first = s.memory.first ?? starterOf(s);
    const istart = startingCurrent(first);
    const now = idling(DC.v, s.values.if, starterOf(s));
    return {
      meters: { istart, iam: now.ia, ifm: s.values.if, speed: now.rpm },
      row: { first },
      trip: istart > DC.startLimit + 0.05 ? {
        code: "machine-start-current",
        text: `With ${first} Ω in series the first current was about ${Math.round(istart)} A, more than the ${DC.startLimit} A allowed. ` +
          "The breaker opened. Put more of the starter's resistance in, then switch on again.",
      } : armatureTrip(now.ia),
      note: "As the motor speeds up its back EMF rises and the current falls. Cut the starter out a little at a time.",
    };
  },
  results: [
    { id: "direct", label: "Starting current with no starting resistance (A)", expected: () => startingCurrent(0),
      method: `At standstill there is no back EMF: I = (V − ${DC.brush}) / Ra.` },
    { id: "starter", label: `Least starter resistance that keeps the start at ${DC.startLimit} A (Ω)`, expected: () => (DC.v - DC.brush) / DC.startLimit - DC.ra,
      method: `R = (V − ${DC.brush}) / I − Ra.` },
  ],
  steps: [
    "Check that the field is connected and set. Choose the starting method.",
    "With all the starter's resistance in, switch on and read the starting current. Then cut the resistance out step by step.",
    "Work out the least resistance that keeps the starting current within its limit, and what would flow with none.",
  ],
};

const noLoadPart: PartSpec = {
  id: "noload",
  label: "No-load losses",
  controls: [
    supply("va", "Armature voltage", "V", 250, 1),
    { id: "if", label: "Field current, set to hold the speed", unit: "A", min: 0, max: 1.5, step: 0.001, start: DC.fieldMotor },
  ],
  meters: [meter("vam", "Armature voltmeter", "V", 1), meter("iam", "Armature ammeter", "A", 3), meter("ifm", "Field ammeter", "A", 3), speedMeter],
  columns: [{ key: "vam", label: "Va (V)" }, { key: "iam", label: "Ia (A)" }, { key: "ifm", label: "If (A)" }, { key: "speed", label: "Speed (rpm)" }],
  interlock: ({ values }) => (values.if < 0.1
    ? { code: "machine-overspeed", text: "There is no field. Set the field current before you give the armature any voltage." } : undefined),
  solve: ({ values }) => {
    const now = idling(values.va, values.if);
    return {
      meters: { vam: values.va, iam: now.ia, ifm: values.if, speed: now.rpm },
      trip: now.rpm > DC.overspeed ? {
        code: "machine-overspeed",
        text: `The speed reached ${Math.round(now.rpm)} rpm with too little field, and the breaker opened. Put the field back before switching on again.`,
      } : armatureTrip(now.ia),
    };
  },
  graphs: [{ title: "No-load input against armature voltage squared", x: { key: "v2", label: "Va² (V²)", of: (d) => Number(d.vam) ** 2 },
    y: [{ key: "po", label: "Va Ia − Ia² Ra (W)", of: (d) => Number(d.vam) * Number(d.iam) - Number(d.iam) ** 2 * DC.ra }] }],
  results: [
    { id: "mech", label: "Mechanical loss at rated speed (W)", tolerance: 0.1, expected: () => DC.mechanical,
      method: "At a constant speed, plot Va Ia − Ia² Ra against Va². The iron loss falls away with the voltage, and the line meets zero at the mechanical loss." },
  ],
  steps: [
    "Set the field, keep the armature voltage at zero and switch on.",
    `Raise the armature voltage in steps. At each, adjust the field current until the speed is ${DC.rpm} rpm, and record.`,
    "Plot the input less the armature copper loss against the voltage squared.",
  ],
};

const motorSettings = (s: Settings) => ({
  type: s.options.type as MotorType, field: s.values.if, ia: s.values.ia, extra: s.options.curve === "rheostat" ? DC.extraArmature : 0,
});

const noLoadReading = (rows: Row[]) => rows.find((r) => Number(r.data.iam) <= DC.noLoadIa + 0.01);
const speedRegulation: Result = {
  id: "reg", label: "Speed regulation at the chosen reading, against your no-load reading (%)", perRow: true, absolute: 0.1,
  expected: ({ row, rows }) => {
    const none = noLoadReading(rows);
    return none && row ? (100 * (Number(none.data.speed) - Number(row.data.speed))) / Number(row.data.speed) : undefined;
  },
  method: "Regulation = (no-load speed − speed on load) / speed on load. It is negative when the speed rises with load.",
};

const loadPart: PartSpec = {
  id: "load",
  label: "Load test",
  options: [
    { id: "type", label: "Motor connected as", choices: [["shunt", "Shunt"], ["cumulative", "Compound, cumulative"], ["differential", "Compound, differential"]] },
    { id: "curve", label: "Characteristic", choices: [["natural", "Natural"], ["rheostat", `Rheostatic: ${DC.extraArmature} Ω added in the armature`]] },
  ],
  controls: [
    { id: "if", label: "Field current, set by the field rheostat", unit: "A", min: 0.3, max: 1.2, step: 0.001, start: DC.fieldMotor },
    { id: "ia", label: "Armature current, set by loading the coupled generator", unit: "A", min: DC.noLoadIa, max: 12, step: 0.05, start: DC.noLoadIa },
  ],
  meters: [meter("vam", "Voltmeter", "V", 1), meter("iam", "Armature ammeter", "A", 2), meter("ifm", "Field ammeter", "A", 3), speedMeter, meter("torque", "Torque", "Nm", 2)],
  columns: [{ key: "iam", label: "Ia (A)" }, { key: "speed", label: "Speed (rpm)" }, { key: "torque", label: "Torque (Nm)" }, { key: "vam", label: "V (V)" }, { key: "ifm", label: "If (A)" }],
  interlock: ({ values }) => (values.ia > DC.noLoadIa + 0.01
    ? { code: "switches-open", text: "Take the load off (armature current at its lowest) before you start the motor." } : undefined),
  solve: (s) => {
    const now = motor(motorSettings(s));
    return {
      meters: { vam: DC.v, iam: s.values.ia, ifm: s.values.if, speed: now.rpm, torque: now.torque },
      trip: armatureTrip(s.values.ia),
    };
  },
  graphs: [
    { title: "Speed against armature current", x: { key: "iam", label: "Ia (A)" }, y: [{ key: "speed", label: "Speed (rpm)" }] },
    { title: "Speed against torque", x: { key: "torque", label: "Torque (Nm)" }, y: [{ key: "speed", label: "Speed (rpm)" }] },
  ],
  results: [
    speedRegulation,
    { id: "eb", label: "Back EMF at the chosen reading (V)", perRow: true,
      expected: ({ row, options }) => (row ? motor({ type: options.type as MotorType, field: Number(row.data.ifm), ia: Number(row.data.iam), extra: options.curve === "rheostat" ? DC.extraArmature : 0 }).eb : undefined),
      method: `Eb = V − Ia × (all the resistance in the armature circuit) − ${DC.brush}.` },
  ],
  steps: [
    "Choose the connection and the characteristic. The motor is started through its starter, which is then cut out.",
    "Set the field so that the shunt motor runs at rated speed with no load, and keep voltage and field as they are.",
    "Load the motor in steps up to rated armature current, recording speed and torque.",
    "Repeat as a cumulative and a differential compound motor, and with resistance in the armature.",
  ],
};

export const DC_EXPERIMENTS: Experiment[] = [
  { id: "machines-9", title: "DC generator tests", objective: "Find a DC generator's magnetisation, load, external and regulation characteristics.",
    nameplate: MACHINE, safety: DC_SAFETY, parts: [resistance, occ, loadChar, external, regulationChar] },
  { id: "machines-10", title: "Parallel operation of DC generators", objective: "Put two shunt generators on one bus bar and move the load between them.",
    nameplate: [["Generators", `two shunt generators, ${DC.v} V, ${DC.ia} A, ${DC.rpm} rpm`], ["G1 internal resistance", `${DC_PARALLEL.r1} Ω`],
      ["G2 internal resistance", `${DC_PARALLEL.r2} Ω`], ["Brush drop", "neglected in this experiment"]],
    safety: DC_SAFETY, parts: [parallelPart] },
  { id: "machines-11", title: "DC motor tests", objective: "Start a DC motor, find its no-load losses and its speed and torque under load.",
    nameplate: MACHINE, safety: DC_SAFETY, parts: [startPart, noLoadPart, loadPart] },
];
