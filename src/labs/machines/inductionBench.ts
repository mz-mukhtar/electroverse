// The benches of the four induction motor experiments.

import { overload, type Asked, type Options, type PartSpec, type Result, type Row, type Settings } from "./bench";
import { SAFETY, type Experiment } from "./experiment";
import { at, blocked, blockedAt, breakdown, noLoad, NS, onLoad, outputFrom, rotorVoltage, running, starting, type Method } from "./induction";
import { COPPER, HOT, INDUCTION as M, LOAD_GENERATOR as G, ROOM } from "./ratings";
import { hot, twoWattmeters } from "./transformer";

const STATOR: [string, string][] = [
  ["Motor", `${M.watts / 1000} kW, three phase, ${M.f} Hz, ${M.poles} poles`],
  ["Stator", `${M.v} V delta, ${M.i} A`],
  ["Full-load speed", `${M.rpm} rpm`],
];
const NAMEPLATE: [string, string][] = [...STATOR, ["Rotor", `slip rings, star, ${Math.round(rotorVoltage(M.v))} V, ${M.rotorI} A`]];

const variac = (top: number, step = 1) => ({ id: "v", label: "Three-phase variac (line voltage)", unit: "V", min: 0, max: top, step, start: 0, supply: true });
const meter = (id: string, label: string, unit: string, digits: number) => ({ id, label, unit, digits });
const LINE = [meter("v1", "Line voltmeter", "V", 1), meter("i1", "Line ammeter", "A", 3)];
const WATTS = [meter("w1", "Wattmeter W1", "W", 1), meter("w2", "Wattmeter W2", "W", 1)];
const SPEED = meter("speed", "Tachometer", "rpm", 1);

const motorTrip = (i: number) => overload(i, M.i, "The motor's line current");
/** The input as the meters show it. */
const input = (point: { v: number; i: number; p: number; rpm: number }) =>
  ({ v1: point.v, i1: point.i, speed: point.rpm, ...twoWattmeters(point.v, point.i, point.p) });
const total = (d: Row["data"]) => Number(d.w1) + Number(d.w2);

// The explorer.

export const regionOf = (s: number) =>
  Math.abs(s) < 1e-9 ? "synchronous speed" : s < 0 ? "generating" : Math.abs(s - 1) < 1e-9 ? "standstill" : s < 1 ? "motoring" : "braking";

const atStart = () => {
  const most = breakdown(M.v);
  // The largest torque comes at standstill when the rotor's resistance is its own over that slip.
  return (M.r2 / most.s - M.r2) / M.rotorFactor;
};

const explorer: PartSpec = {
  id: "explorer",
  label: "Torque against slip",
  controls: [
    variac(420),
    { id: "slip", label: "Slip, set by the machine coupled to the shaft", unit: "", min: -1, max: 2, step: 0.005, start: 1 },
    { id: "rext", label: "External resistance in each rotor phase", unit: "Ω", min: 0, max: 20, step: 0.1, start: 0 },
  ],
  meters: [meter("s", "Slip", "", 3), SPEED, meter("torque", "Torque", "Nm", 2), meter("i1", "Line ammeter", "A", 2), meter("p", "Input power", "W", 0)],
  columns: [{ key: "v", label: "V (V)" }, { key: "rext", label: "Rotor R added (Ω)" }, { key: "s", label: "Slip" }, { key: "speed", label: "Speed (rpm)" },
    { key: "torque", label: "Torque (Nm)" }, { key: "i1", label: "I (A)" }, { key: "region", label: "Region" }],
  solve: ({ values }) => {
    const point = at(values.v, values.slip, values.rext);
    return {
      meters: { s: values.slip, speed: values.v > 0 ? point.rpm : 0, torque: point.torque, i1: point.i, p: point.p },
      row: { region: regionOf(values.slip) },
      note: `This is ${regionOf(values.slip)}. Nothing trips on this explorer; a real motor could not stay at most of these slips for long.`,
    };
  },
  // A line would join points taken with different resistances.
  graphs: [{ title: "Torque against slip, your points", marks: true, x: { key: "s", label: "Slip" }, y: [{ key: "torque", label: "Torque (Nm)" }] }],
  results: [
    { id: "tmax", label: `Greatest motoring torque at ${M.v} V (Nm)`, expected: () => breakdown(M.v).torque,
      method: "Move the slip until the torque stops rising, or use T_max ∝ V² / (X1 + X2') from the equivalent circuit." },
    { id: "smax", label: "Slip at that torque, with no external resistance", expected: () => breakdown(M.v).s,
      method: "Read the slip at the top of the motoring curve. It is proportional to the rotor resistance." },
    { id: "tstart", label: `Starting torque at ${M.v} V, with no external resistance (Nm)`, expected: () => at(M.v, 1).torque,
      method: "The torque at slip 1." },
    { id: "rmax", label: "External resistance per rotor phase that gives the greatest torque at starting (Ω)", expected: atStart,
      method: `The slip of greatest torque is proportional to the rotor circuit's resistance: move it to 1. A referred resistance is ${M.rotorFactor} times the real one.` },
  ],
  steps: [
    "Switch on and raise the variac to rated voltage.",
    "Move the slip from −1 to 2, recording points in the braking, motoring and generating regions.",
    "Add resistance in the rotor circuit and see where the greatest torque moves to, and what it does at starting.",
  ],
};

// Terminals, resistance and ratio.

/** The six unmarked terminals of this motor: three windings, each [start, end]. */
export function windingsOf(seed: number): [number, number][] {
  const order = [1, 2, 3, 4, 5, 6];
  let x = (Math.abs(Math.trunc(seed)) % 2147483646) + 1;
  for (let i = order.length - 1; i > 0; i--) {
    x = (x * 48271) % 2147483647;
    const k = x % (i + 1);
    [order[i], order[k]] = [order[k], order[i]];
  }
  return [[order[0], order[1]], [order[2], order[3]], [order[4], order[5]]];
}

/** What the voltmeter reads: between two terminals, or on the third winding with two joined. */
export function probe(seed: number, test: string, first: number, second: number): { v: number; note?: string } {
  const windings = windingsOf(seed);
  const of = (t: number) => windings.findIndex((w) => w.includes(t));
  if (first === second) return { v: 0, note: "Choose two different terminals." };
  if (test === "continuity") return { v: of(first) === of(second) ? M.probe : 0 };
  if (of(first) === of(second)) return { v: 0, note: "Those two terminals are the two ends of one winding: join two different windings." };
  // The third winding sees a voltage only when a start is joined to an end.
  const start = (t: number) => windings[of(t)][0] === t;
  return { v: start(first) !== start(second) ? M.probe : 0 };
}

const numbers = (text: string) => (text.match(/\d/g) ?? []).map(Number);

const terminalChoices: [string, string][] = [1, 2, 3, 4, 5, 6].map((n) => [String(n), `Terminal ${n}`]);

const terminals: PartSpec = {
  id: "terminals",
  label: "Finding the six terminals",
  options: [
    { id: "test", label: "Test", inRows: true, choices: [["continuity", "Continuity"], ["series", "Series test"]] },
    { id: "first", label: "First terminal", inRows: true, choices: terminalChoices },
    { id: "second", label: "Second terminal", inRows: true, choices: [...terminalChoices.slice(1), terminalChoices[0]] },
  ],
  meters: [meter("v", "Voltmeter", "V", 1)],
  columns: [{ key: "test", label: "Test" }, { key: "first", label: "First" }, { key: "second", label: "Second" }, { key: "v", label: "Reading (V)" }],
  solve: ({ options, seed }) => {
    const { v, note } = probe(seed, options.test, Number(options.first), Number(options.second));
    return { meters: { v }, note };
  },
  results: [
    { id: "pairs", label: "The two terminals of each winding, as three pairs, such as 1-4, 2-5, 3-6", method: "Two terminals belong to one winding when the voltmeter deflects between them.",
      expected: ({ seed }) => windingsOf(seed).map((w) => w.join("-")).join(", "),
      matches: (text, { seed }: Asked) => {
        const given = numbers(text);
        const same = (a: number, b: number) => windingsOf(seed).some((w) => w.includes(a) && w.includes(b));
        return given.length === 6 && new Set(given).size === 6 && [0, 2, 4].every((k) => same(given[k], given[k + 1]));
      } },
    { id: "starts", label: "The three starts (one of each winding), such as 1, 2, 6", method:
        "Call one end of a winding its start. Join the other end to one end of a second winding: if the third winding shows a voltage, that end is the second winding's start. Do the same for the third.",
      expected: ({ seed }) => windingsOf(seed).map((w) => w[0]).join(", "),
      matches: (text, { seed }: Asked) => {
        const given = numbers(text);
        const windings = windingsOf(seed);
        // Any one end may be called A's start; the other two must then match it.
        return given.length === 3 && [0, 1].some((side) => windings.every((w) => given.includes(w[side])));
      } },
  ],
  steps: [
    "Find the pairs first. In the continuity test a supply and voltmeter go between two terminals: try pairs until you know which belong to each winding.",
    "Then the series test: join one terminal of a winding to one of another. A voltage on the third winding means a start is joined to an end.",
    "Write down the three pairs and the three starts.",
  ],
};

const ROTOR25_LINES = (2 * (M.r2 / M.rotorFactor) * (COPPER + ROOM)) / (COPPER + HOT);
const linesOf = (o: Options) => (o.winding === "stator" ? M.r25Lines : ROTOR25_LINES);
/** Between two lines of a delta there is ⅔ of a phase; between two of a star, two phases. */
const phaseOf = (o: Options) => linesOf(o) * (o.winding === "stator" ? 1.5 : 0.5);

const resistance: PartSpec = {
  id: "resistance",
  label: "Winding resistance",
  options: [{ id: "winding", label: "Winding measured", choices: [["stator", "Stator (delta), between two lines"], ["rotor", "Rotor (star), between two slip rings"]] }],
  controls: [{ id: "v", label: "DC supply", unit: "V", min: 0, max: 40, step: 0.1, start: 0, supply: true }],
  meters: [meter("vdc", "DC voltmeter", "V", 2), meter("idc", "DC ammeter", "A", 3)],
  columns: [{ key: "vdc", label: "V (V)" }, { key: "idc", label: "I (A)" }],
  solve: ({ options, values }) => {
    const i = values.v / linesOf(options);
    return { meters: { vdc: values.v, idc: i }, trip: overload(i, options.winding === "stator" ? M.i : M.rotorI, "The winding current") };
  },
  results: [
    { id: "lines", label: "Resistance between the two terminals, at 25 °C (Ω)", expected: ({ options }) => linesOf(options), method: "R = V / I." },
    { id: "phase", label: "Resistance of one phase, at 25 °C (Ω)", expected: ({ options }) => phaseOf(options),
      method: "For a delta stator one phase is 1.5 times what is read between two lines. The manual prints this as r = 3/2 r, which holds for delta only: for a star winding one phase is half the reading." },
    { id: "hot", label: "Resistance of one phase, at 75 °C (Ω)", expected: ({ options }) => hot(phaseOf(options)),
      method: "R75 = R25 × (235 + 75) / (235 + 25)." },
  ],
  steps: [
    "Choose the winding and keep the DC supply at zero.",
    "Switch on, raise the supply until a good part of the rated current flows, and record two or three readings.",
    "Find the phase resistance. r = 3/2 × the reading holds for the delta stator only; for the star rotor the phase value is half the reading.",
  ],
};

const ratio: PartSpec = {
  id: "ratio",
  label: "Transformation ratio and rotor EMF",
  controls: [variac(M.v)],
  meters: [meter("v1", "Stator line voltmeter", "V", 1), meter("v12", "Rings 1-2", "V", 1), meter("v23", "Rings 2-3", "V", 1), meter("v31", "Rings 3-1", "V", 1)],
  columns: [{ key: "v1", label: "V1 (V)" }, { key: "v12", label: "V12 (V)" }, { key: "v23", label: "V23 (V)" }, { key: "v31", label: "V31 (V)" }],
  solve: ({ values }) => {
    const e = rotorVoltage(values.v);
    return { meters: { v1: values.v, v12: e, v23: e, v31: e }, note: values.v > 0 ? "The rotor circuit is open: the motor stands still." : undefined };
  },
  results: [
    { id: "k", label: "Average transformation ratio, stator line to rotor line", expected: () => M.v / rotorVoltage(M.v), method: "K = V1 / V12 for each pair of rings, then the average." },
    { id: "e2", label: "Rotor EMF between rings at rated voltage (V)", expected: () => rotorVoltage(M.v), method: "The average of V12, V23 and V31 with the rated voltage on the stator." },
  ],
  steps: [
    "Leave the rotor circuit open. With the variac at zero, switch on and raise it to the rated voltage.",
    "Record the stator voltage and the three voltages between the slip rings, and work out the ratio.",
  ],
};

// Starting.

const METHODS: [Method, string][] = [
  ["dol", "Direct on line"], ["stardelta", "Star-delta switch"], ["auto65", `Auto-transformer, ${M.start.taps[0] * 100} % tapping`],
  ["auto80", `Auto-transformer, ${M.start.taps[1] * 100} % tapping`], ["reactor", `Stator reactor, ${M.start.reactor} Ω per line`],
  ["rotor", `Rotor resistance, ${M.start.rotorResistance} Ω per phase`],
];
const POSITIONS: Record<Method, [string, string]> = {
  dol: ["Running position", "Running position"], stardelta: ["Switch at Y (star)", "Switch at Δ (delta)"],
  auto65: ["Auto-transformer in", "Auto-transformer out"], auto80: ["Auto-transformer in", "Auto-transformer out"],
  reactor: ["Reactor in", "Reactor shorted out"], rotor: ["Resistance in", "Resistance cut out"],
};

const fraction = (id: string, label: string, key: string, of: "supply" | "torque" | "motor"): Result => ({
  id, label, perRow: true,
  expected: ({ row }) => (row ? Number(row.data[key]) / starting("dol")[of] : undefined),
  method: "Divide the chosen reading's value by the value for direct-on-line starting. Reduced voltage k gives k² of the supply current and of the torque.",
});

const start: PartSpec = {
  id: "starting",
  label: "Starting the motor",
  options: [{ id: "method", label: "Starting method", inRows: true, choices: METHODS }],
  toggles: Object.entries(POSITIONS).filter(([m]) => m !== "dol").map(([m, [open, closed]]) =>
    ({ id: `run-${m}`, open, closed, show: (o: Options) => o.method === m })),
  meters: [
    meter("motor", "Motor line current at the instant of starting", "A", 2), meter("supply", "Supply current at the instant of starting", "A", 2),
    meter("torque", "Torque at the instant of starting", "Nm", 2), meter("i1", "Motor line current now", "A", 2), SPEED,
  ],
  columns: [{ key: "method", label: "Method" }, { key: "position", label: "Changeover" }, { key: "motor", label: "Motor I (A)" }, { key: "supply", label: "Supply I (A)" },
    { key: "torque", label: "Torque (Nm)" }, { key: "i1", label: "Running I (A)" }, { key: "speed", label: "Speed (rpm)" }],
  solve: ({ options, toggles }) => {
    const method = options.method as Method;
    const first = starting(method);
    const now = toggles[`run-${method}`] ? noLoad(M.v) : running(method);
    return {
      meters: { ...first, i1: now?.i ?? 0, speed: now?.rpm ?? 0 },
      row: { position: POSITIONS[method][toggles[`run-${method}`] ? 1 : 0] },
      note: "The first three meters hold what they showed as the motor was switched on: a starting surge, which the breaker rides through.",
    };
  },
  interlock: ({ options, toggles }, answers) => {
    if (toggles[`run-${options.method}`])
      return { code: "switches-open", text: "Put the starter back to its starting position before you switch on: as it is, this would be a direct-on-line start." };
    return options.method === "rotor" && !answers.rotor?.ok
      ? { code: "motor-not-identified", text: "Look at the rotor and say what kind it is, under Your results, before putting resistance in its circuit." }
      : undefined;
  },
  results: [
    { id: "rotor", label: "The rotor of this motor is", choices: [["wound", "Wound, brought out on slip rings"], ["cage", "Squirrel cage"]],
      expected: () => "wound", method: "Look at the rotor: a wound rotor has three slip rings with brushes on them; a cage has bars and end rings, and nothing to connect to." },
    fraction("sup", "Supply current of the chosen reading, as a fraction of direct on line", "supply", "supply"),
    fraction("trq", "Starting torque of the chosen reading, as a fraction of direct on line", "torque", "torque"),
    { id: "half", label: "Auto-transformer ratio that would halve the direct-on-line supply current", expected: () => Math.sqrt(0.5),
      method: "The supply current is k² times that of direct starting, so k = √0.5." },
  ],
  steps: [
    "Identify the rotor.",
    "Choose a method and switch on with the changeover in its starting position. Record.",
    "When the motor is up to speed, work the changeover to its running position, then switch off.",
    "Do the same for every method you can, and compare the currents and torques.",
  ],
};

// No load, blocked rotor and load.

const ratedNoLoad = () => noLoad(M.v)!;
/** The manual's method for the exciting branch, applied to the model's readings. */
export function excitingByManual() {
  const point = ratedNoLoad();
  const iPhase = point.i / Math.sqrt(3);
  const iron = point.p - M.mechanical - 3 * iPhase ** 2 * M.r1;
  const rc = (3 * M.v ** 2) / iron;
  return { iron, rc, xm: M.v / Math.sqrt(iPhase ** 2 - (M.v / rc) ** 2) };
}
/** And for the series branch, at rated current with the rotor held. */
export function seriesByManual() {
  const point = blocked(blockedAt(M.i));
  const iPhase = point.i / Math.sqrt(3);
  const r = point.p / (3 * iPhase ** 2);
  const x = Math.sqrt((point.v / iPhase) ** 2 - r ** 2);
  return { r, x, r2: r - M.r1, x1: x / 2 };
}

const noload: PartSpec = {
  id: "noload",
  label: "No-load test",
  controls: [variac(Math.round(M.v * 1.2))],
  meters: [...LINE, ...WATTS, SPEED],
  columns: [{ key: "v1", label: "V (V)" }, { key: "i1", label: "I0 (A)" }, { key: "w1", label: "W1 (W)" }, { key: "w2", label: "W2 (W)" }, { key: "speed", label: "Speed (rpm)" }],
  solve: ({ values }) => {
    const turning = noLoad(values.v);
    const point = turning ?? blocked(values.v);
    return {
      meters: input(point),
      trip: motorTrip(point.i),
      note: !turning && values.v > 0 ? "The voltage is too low to turn the motor: raise it." : undefined,
    };
  },
  graphs: [
    { title: "No-load power against voltage", x: { key: "v1", label: "V (V)" }, y: [{ key: "po", label: "P0 (W)", of: total }] },
    { title: "No-load power against voltage squared", x: { key: "v2", label: "V² (V²)", of: (d) => Number(d.v1) ** 2 }, y: [{ key: "po", label: "P0 (W)", of: total }] },
  ],
  results: [
    { id: "mech", label: "Mechanical loss (W)", tolerance: 0.1, expected: () => M.mechanical,
      method: "Plot P0 against V². The iron and copper losses fall away with the voltage, so the line meets V = 0 at the mechanical loss." },
    { id: "rc", label: "Core-loss resistance Rc per phase (Ω)", tolerance: 0.1, expected: () => excitingByManual().rc,
      method: `At rated voltage, Pfe = P0 − Pmech − 3 Iph² R1 with Iph = I0 / √3 and R1 = ${M.r1} Ω, then Rc = 3 V² / Pfe.` },
    { id: "xm", label: "Magnetising reactance Xm per phase (Ω)", tolerance: 0.1, expected: () => excitingByManual().xm,
      method: "Ic = V / Rc, Im = √(Iph² − Ic²), Xm = V / Im." },
  ],
  steps: [
    "With the variac at zero, switch on and raise the voltage.",
    "Record from the lowest voltage the motor turns well at up to 1.2 times rated.",
    "Plot P0 against V and against V², and find the mechanical loss, the iron loss and the exciting branch.",
  ],
};

const held: PartSpec = {
  id: "blocked",
  label: "Blocked-rotor test",
  controls: [variac(130, 0.1)],
  meters: [...LINE, ...WATTS],
  columns: [{ key: "v1", label: "V (V)" }, { key: "i1", label: "I (A)" }, { key: "w1", label: "W1 (W)" }, { key: "w2", label: "W2 (W)" }],
  solve: ({ values }) => {
    const point = blocked(values.v);
    return { meters: input(point), trip: motorTrip(point.i), note: values.v > 0 ? "The rotor is held and the slip rings are shorted." : undefined };
  },
  graphs: [
    { title: "Input power against current", x: { key: "i1", label: "I (A)" }, y: [{ key: "p", label: "Psh (W)", of: total }] },
    { title: "Equivalent resistance and reactance against current", x: { key: "i1", label: "I (A)" }, y: [
      { key: "r", label: "Rsc (Ω)", of: (d) => total(d) / Number(d.i1) ** 2 },
      { key: "x", label: "Xsc (Ω)", of: (d) => Math.sqrt(Math.max(0, (Math.sqrt(3) * Number(d.v1) / Number(d.i1)) ** 2 - (total(d) / Number(d.i1) ** 2) ** 2)) },
    ] },
  ],
  results: [
    { id: "rsc", label: "Rsc per phase, at rated current (Ω)", expected: () => seriesByManual().r, method: "Rsc = Psh / (3 Iph²), with Iph = I / √3 in the delta." },
    { id: "xsc", label: "Xsc per phase, at rated current (Ω)", expected: () => seriesByManual().x, method: "Zsc = V / Iph, then Xsc = √(Zsc² − Rsc²)." },
    { id: "r2", label: "Referred rotor resistance R2' (Ω)", tolerance: 0.1, expected: () => seriesByManual().r2, method: `R2' = Rsc − R1, with R1 = ${M.r1} Ω at 75 °C from the DC test.` },
    { id: "x1", label: "Leakage reactance X1, taken equal to X2' (Ω)", tolerance: 0.1, expected: () => seriesByManual().x1, method: "X1 = X2' = Xsc / 2." },
  ],
  steps: [
    "Hold the rotor. With the variac at zero, switch on.",
    "Raise the voltage slowly until the current is about 1.2 times rated, recording on the way.",
    "Work out Rsc and Xsc, and with the no-load test the parameters of the equivalent circuit.",
  ],
};

const chosen = (f: (d: Row["data"]) => number) => ({ row }: Asked) => (row && Number(row.data.speed) > 0 ? f(row.data) : undefined);
const shaft = (d: Row["data"]) => outputFrom(Number(d.va), Number(d.ia), Number(d.if), Number(d.rf));

const loadPart: PartSpec = {
  id: "load",
  label: "Load test",
  controls: [
    variac(400),
    { id: "rl", label: "Load resistance on the generator", unit: "Ω", min: 15, max: 300, step: 1, start: 300 },
    { id: "rh", label: "Generator field rheostat", unit: "Ω", min: 0, max: 200, step: 1, start: 0 },
  ],
  toggles: [{ id: "sw2", open: "Load switch open", closed: "Load switch closed" }],
  meters: [...LINE, ...WATTS, SPEED, meter("va", "Generator voltmeter Va", "V", 1), meter("ia", "Generator load ammeter Ia", "A", 2), meter("if", "Generator field ammeter If", "A", 3)],
  columns: [{ key: "v1", label: "V (V)" }, { key: "i1", label: "I (A)" }, { key: "w1", label: "W1 (W)" }, { key: "w2", label: "W2 (W)" }, { key: "speed", label: "Speed (rpm)" },
    { key: "va", label: "Va (V)" }, { key: "ia", label: "Ia (A)" }, { key: "if", label: "If (A)" }, { key: "rf", label: "Rf (Ω)" }],
  solve: ({ values, toggles }: Settings) => {
    const field = G.field + values.rh;
    const now = onLoad(values.v, toggles.sw2 ? values.rl : undefined, field);
    return {
      meters: { ...input(now.motor), va: now.va, ia: now.ia, if: now.if },
      row: { rf: field },
      trip: motorTrip(now.motor.i),
      note: now.stalled ? "The load is more than the motor can turn at this voltage: it has stalled." : undefined,
    };
  },
  graphs: ([["i1", "Line current I (A)"], ["speed", "Speed (rpm)"]] as const).map(([key, label]) => ({
    title: `${label.replace(/ \(.*/, "")} against generator output`, x: { key: "pg", label: "Va × Ia (W)", of: (d: Row["data"]) => Number(d.va) * Number(d.ia) }, y: [{ key, label }],
  })),
  results: [
    { id: "out", label: "Motor output at the chosen reading (W)", perRow: true, expected: chosen(shaft),
      method: `Pout = Va Ia + Ia² Ra + If² Rf + Pmech, with Ra = ${G.ra} Ω, Rf the whole field circuit (in the table) and the generator's mechanical loss ${G.mechanical} W.` },
    { id: "eff", label: "Motor efficiency at the chosen reading (%)", perRow: true, expected: chosen((d) => (100 * shaft(d)) / total(d)), method: "η = Pout / (W1 + W2)." },
    { id: "slip", label: "Slip at the chosen reading (%)", perRow: true, absolute: 0.05, expected: chosen((d) => (100 * (NS - Number(d.speed))) / NS), method: `s = (${NS} − n) / ${NS}.` },
    { id: "torque", label: "Shaft torque at the chosen reading (Nm)", perRow: true, expected: chosen((d) => shaft(d) / ((2 * Math.PI * Number(d.speed)) / 60)), method: "T = Pout / (2π n / 60)." },
    { id: "pf", label: "Power factor at the chosen reading", perRow: true, expected: chosen((d) => total(d) / (Math.sqrt(3) * Number(d.v1) * Number(d.i1))), method: "cos φ = (W1 + W2) / (√3 V I)." },
  ],
  steps: [
    "Start the motor: variac at zero, load switch open, switch on and raise to the rated voltage.",
    "Set the load resistance high, close the load switch, then lower the resistance in steps until the motor draws its rated current, recording each time.",
    "Work out the output, efficiency, slip, torque and power factor, and plot them against the output.",
  ],
};

export const MOTORS: Experiment[] = [
  { id: "machines-5", title: "Three-phase induction motor", objective: "Explore how an induction motor's torque depends on slip and rotor resistance.",
    nameplate: NAMEPLATE, safety: SAFETY.machine, parts: [explorer] },
  { id: "machines-6", title: "Induction motor tests", objective: "Find a motor's terminals, its winding resistances and its transformation ratio.",
    nameplate: NAMEPLATE, safety: SAFETY.machine, parts: [terminals, resistance, ratio] },
  { id: "machines-7", title: "Induction motor starting", objective: "Compare the starting current and torque of the ways of starting a motor.",
    // The rotor is left off: the student is to identify it.
    nameplate: STATOR, safety: SAFETY.machine, parts: [start] },
  { id: "machines-8", title: "Induction motor no-load, short-circuit and load tests", objective: "Find a motor's equivalent circuit and its performance under load.",
    nameplate: NAMEPLATE, safety: SAFETY.machine, parts: [noload, held, loadPart] },
];

