// The benches of the four transformer experiments.

import { overload, type Options, type PartSpec, type Result, type Settings } from "./bench";
import { SAFETY, type Experiment } from "./experiment";
import { BANK, PARALLEL, TRANSFORMER as T } from "./ratings";
import {
  ALL_GROUPS, acPolarity, bankLoad, bankOpen, bankShort, bestLoad, connectionOf, coreLoss, dcKick, groupName,
  groupVoltages, hot, loaded, openCircuit, paralleled, phaseCurrent, powerFactor, predicted, RATIO, shortCircuit,
  windingDc, type LoadKind, type Side,
} from "./transformer";

const NAMEPLATE: [string, string][] = [
  ["Rating", `${T.va / 1000} kVA, single phase, ${T.f} Hz`],
  ["High voltage", `${T.v1} V, ${T.i1} A`],
  ["Low voltage", `${T.v2} V, ${T.i2} A`],
  ["Room temperature", "25 °C"],
];
const BANK_NAMEPLATE: [string, string][] = [
  ["Bank", `three units of ${T.va / 1000} kVA, ${(3 * T.va) / 1000} kVA, ${T.f} Hz`],
  ["Each unit", `${T.v1}/${T.v2} V, ${T.i1}/${T.i2} A`],
  ["High-voltage line", `${BANK.hvStar} V in star, ${BANK.hvDelta} V in delta`],
  ["Low-voltage line", `${BANK.lvStar} V in star, ${BANK.lvDelta} V in delta`],
];

/** The Rc, Xm or series impedance of the model, as seen from the winding that is supplied. */
const seen = (value: number, side: Side) => (side === "hv" ? value : value / RATIO ** 2);
const sideOf = (o: Options) => o.side as Side;
const rated = (side: Side) => (side === "hv" ? { v: T.v1, i: T.i1 } : { v: T.v2, i: T.i2 });
const supplyOf = (s: Settings) => (sideOf(s.options) === "hv" ? s.values.vh : s.values.vl);

const variac = (id: string, label: string, max: number, step: number, show?: (o: Options) => boolean) =>
  ({ id, label, unit: "V", min: 0, max, step, start: 0, supply: true, show });

const HV = (o: Options) => o.side === "hv";
const LV = (o: Options) => o.side === "lv";

/** Core and copper loss at rating, as the two tests give them. */
export const ratedLosses = () => ({
  core: openCircuit(T.v1).p,
  copper: (() => {
    const at = shortCircuit(10);
    return at.p * (T.i1 / at.i) ** 2;
  })(),
});

const single: PartSpec[] = [
  {
    id: "resistance",
    label: "Winding resistance",
    options: [{ id: "side", label: "Winding measured", choices: [["hv", `High voltage (${T.v1} V)`], ["lv", `Low voltage (${T.v2} V)`]] }],
    controls: [variac("v", "DC supply", 6, 0.01)],
    meters: [{ id: "vdc", label: "DC voltmeter", unit: "V", digits: 3 }, { id: "idc", label: "DC ammeter", unit: "A", digits: 3 }],
    columns: [{ key: "vdc", label: "V (V)" }, { key: "idc", label: "I (A)" }],
    solve: ({ options, values }) => {
      const side = sideOf(options);
      const at = windingDc(values.v, side);
      return { meters: { vdc: at.v, idc: at.i }, trip: overload(at.i, rated(side).i, "The winding current") };
    },
    results: [
      { id: "r25", label: "Resistance of this winding as measured, at 25 °C (Ω)", expected: ({ options }) => T.dc[sideOf(options)],
        method: "R = V / I from a row of the table, or the mean of several." },
      { id: "r75", label: "Resistance of this winding at 75 °C (Ω)", expected: ({ options }) => hot(T.dc[sideOf(options)]),
        method: "Copper's resistance rises with temperature: R75 = R25 × (235 + 75) / (235 + 25)." },
    ],
    steps: [
      "Choose the winding, and keep the DC supply at zero.",
      "Switch on, raise the supply until a good part of the rated current flows, and record. Take two or three readings.",
      "Work out V / I, correct it to 75 °C, then switch off and measure the other winding.",
    ],
  },
  {
    id: "oc",
    label: "Open-circuit test",
    options: [{ id: "side", label: "Windings", choices: [["hv", "Supply high voltage, leave low voltage open"], ["lv", "Supply low voltage, leave high voltage open"]] }],
    controls: [variac("vh", "Variac (supply)", 250, 1, HV), variac("vl", "Variac (supply)", 125, 1, LV)],
    meters: [
      { id: "v1", label: "Supply voltmeter", unit: "V", digits: 1 }, { id: "i1", label: "Supply ammeter", unit: "A", digits: 3 },
      { id: "p", label: "Wattmeter", unit: "W", digits: 2 }, { id: "v2", label: "Voltmeter on the open winding", unit: "V", digits: 1 },
    ],
    columns: [{ key: "v1", label: "V (V)" }, { key: "i1", label: "I (A)" }, { key: "p", label: "P (W)" }, { key: "v2", label: "Open winding (V)" }],
    solve: (s) => {
      const side = sideOf(s.options);
      const at = openCircuit(supplyOf(s), side);
      return { meters: { v1: at.v, i1: at.i, p: at.p, v2: at.v2 }, trip: overload(at.i, rated(side).i, "The supply current") };
    },
    graphs: [
      { title: "Core loss against voltage", x: { key: "v1", label: "V (V)" }, y: [{ key: "p", label: "P (W)" }] },
      { title: "Exciting current against voltage", x: { key: "v1", label: "V (V)" }, y: [{ key: "i1", label: "I (A)" }] },
      { title: "Power factor against voltage", x: { key: "v1", label: "V (V)" },
        y: [{ key: "pf", label: "cos φ", of: (d) => Number(d.p) / (Number(d.v1) * Number(d.i1)) }] },
    ],
    results: [
      { id: "ratio", label: "Turns ratio, high voltage to low voltage", expected: ({ options }) => {
          const side = sideOf(options);
          const at = openCircuit(rated(side).v, side);
          return side === "hv" ? at.v / at.v2 : at.v2 / at.v;
        }, method: "The ratio of the two voltmeters: high-voltage reading divided by low-voltage reading." },
      { id: "pf", label: "No-load power factor at rated voltage", expected: ({ options }) => openCircuit(rated(sideOf(options)).v, sideOf(options)).pf,
        method: "cos φ0 = P0 / (V0 I0), from the row at rated voltage." },
      { id: "rc", label: "Core-loss resistance Rc, seen from the supplied winding (Ω)", tolerance: 0.1,
        expected: ({ options }) => seen(T.rc, sideOf(options)), method: "Neglecting the small series drop, Rc = V0² / P0." },
      { id: "xm", label: "Magnetising reactance Xm, seen from the supplied winding (Ω)", tolerance: 0.1,
        expected: ({ options }) => seen(T.xm, sideOf(options)),
        method: "Ic = V0 / Rc, then Im = √(I0² − Ic²), and Xm = V0 / Im." },
    ],
    steps: [
      "Keep the variac at zero, then switch on.",
      "Raise the voltage in steps up to the rated voltage of the supplied winding, recording at each step.",
      "Look at the shapes of the exciting current and of the B-H loop.",
      "Plot P, I and cos φ against voltage, and work out the turns ratio, Rc and Xm at rated voltage.",
    ],
  },
  {
    id: "sc",
    label: "Short-circuit test",
    options: [{ id: "side", label: "Shorted winding", choices: [["hv", "Short the low voltage, supply high voltage"], ["lv", "Short the high voltage, supply low voltage"]] }],
    controls: [variac("vh", "Variac (supply)", 25, 0.01, HV), variac("vl", "Variac (supply)", 12, 0.01, LV)],
    meters: [
      { id: "v1", label: "Supply voltmeter", unit: "V", digits: 2 }, { id: "i1", label: "Supply ammeter", unit: "A", digits: 3 },
      { id: "p", label: "Wattmeter", unit: "W", digits: 2 },
    ],
    columns: [{ key: "v1", label: "V (V)" }, { key: "i1", label: "I (A)" }, { key: "p", label: "P (W)" }],
    solve: (s) => {
      const side = sideOf(s.options);
      const at = shortCircuit(supplyOf(s), side);
      return { meters: { v1: at.v, i1: at.i, p: at.p }, trip: overload(at.i, rated(side).i, "The supply current") };
    },
    graphs: [
      { title: "Copper loss against current", x: { key: "i1", label: "I (A)" }, y: [{ key: "p", label: "P (W)" }] },
      { title: "Power factor against current", x: { key: "i1", label: "I (A)" },
        y: [{ key: "pf", label: "cos φ", of: (d) => Number(d.p) / (Number(d.v1) * Number(d.i1)) }] },
    ],
    results: [
      { id: "req", label: "Equivalent resistance, seen from the supplied winding (Ω)", expected: ({ options }) => seen(T.r1 + T.r2, sideOf(options)),
        method: "Rsh = Psh / Ish²." },
      { id: "xeq", label: "Equivalent leakage reactance, seen from the supplied winding (Ω)", expected: ({ options }) => seen(T.x1 + T.x2, sideOf(options)),
        method: "Zsh = Vsh / Ish, then Xsh = √(Zsh² − Rsh²)." },
      { id: "pf", label: "Short-circuit power factor", expected: ({ options }) => {
          const at = shortCircuit(5, sideOf(options));
          return at.pf;
        }, method: "cos φsh = Psh / (Vsh Ish)." },
    ],
    steps: [
      "Keep the variac at zero and choose which winding is shorted.",
      "Switch on and raise the voltage slowly until the rated current of the supplied winding flows, recording at a few steps.",
      "Work out the equivalent resistance and reactance, and compare the resistance with the one from the DC test.",
    ],
  },
  {
    id: "load",
    label: "Load test",
    options: [{ id: "load", label: "Load", choices: [["r", "Resistive, unity power factor"], ["lag", "Resistive-inductive, 0.7 lagging"], ["lead", "Resistive-capacitive, 0.7 leading"]] }],
    controls: [
      variac("v", "Variac (high-voltage supply)", 240, 1),
      { id: "set", label: "Load, as the secondary current it draws at rated voltage", unit: "A", min: 0, max: 12, step: 0.01, start: 0 },
    ],
    meters: [
      { id: "v1", label: "Primary voltmeter", unit: "V", digits: 1 }, { id: "i1", label: "Primary ammeter", unit: "A", digits: 3 },
      { id: "p1", label: "Input wattmeter", unit: "W", digits: 1 }, { id: "v2", label: "Secondary voltmeter", unit: "V", digits: 2 },
      { id: "i2", label: "Secondary ammeter", unit: "A", digits: 2 },
    ],
    columns: [{ key: "v1", label: "V1 (V)" }, { key: "i1", label: "I1 (A)" }, { key: "p1", label: "P1 (W)" }, { key: "v2", label: "V2 (V)" }, { key: "i2", label: "I2 (A)" }],
    solve: ({ options, values }) => {
      const at = loaded(values.v, values.set, options.load as LoadKind);
      return { meters: { ...at }, trip: overload(at.i2, T.i2, "The secondary current") };
    },
    graphs: [
      { title: "Secondary voltage against load current", x: { key: "i2", label: "I2 (A)" }, y: [{ key: "v2", label: "V2 (V)" }] },
      { title: "Efficiency against load current", x: { key: "i2", label: "I2 (A)" }, y: [{ key: "eff", label: "η (%)",
        of: (d, o) => (Number(d.p1) > 0 ? (100 * Number(d.v2) * Number(d.i2) * powerFactor(o.load as LoadKind)) / Number(d.p1) : NaN) }] },
    ],
    results: [
      { id: "eff", label: "Efficiency at the chosen reading (%)", perRow: true, expected: ({ row, options }) => {
          if (!row || !(Number(row.data.p1) > 0)) return undefined;
          return (100 * Number(row.data.v2) * Number(row.data.i2) * powerFactor(options.load as LoadKind)) / Number(row.data.p1);
        }, method: "η = P2 / P1, where P2 = V2 I2 cos φ of the load and P1 is the input wattmeter." },
      { id: "reg", label: "Regulation at the chosen reading (%)", perRow: true, absolute: 0.1, expected: ({ row }) => {
          if (!row || !(Number(row.data.v1) > 0)) return undefined;
          const none = openCircuit(Number(row.data.v1)).v2;
          return (100 * (none - Number(row.data.v2))) / none;
        }, method: "Regulation = (V2 with no load − V2) / V2 with no load. Take a reading with the load at zero for the first. It is negative when the voltage rises." },
      ...[0.25, 0.5, 0.75, 1].map((x): Result => ({
        id: `pre${x * 100}`,
        label: `Efficiency predicted from the open and short-circuit tests, at ${x === 1 ? "full" : x === 0.5 ? "½" : x === 0.25 ? "¼" : "¾"} load and 0.7 power factor (%)`,
        expected: () => {
          const { core, copper } = ratedLosses();
          return 100 * predicted(x, 0.7, core, copper);
        },
        method: "η = x S cos φ / (x S cos φ + Poc + x² Psh), with S = 1000 VA, x the share of full load, Poc from the open-circuit test and Psh from the short-circuit test at rated current.",
      })),
      { id: "best", label: "Share of full load at which the efficiency is greatest", expected: () => {
          const { core, copper } = ratedLosses();
          return bestLoad(core, copper);
        }, method: "The efficiency is greatest when the copper loss x² Psh equals the core loss Poc, so x = √(Poc / Psh)." },
    ],
    steps: [
      "Choose the load. With the variac at zero, switch on, then raise it to the rated voltage.",
      "Record with no load first, then raise the load in steps to the rated secondary current.",
      "Repeat for the other two loads. Print or note each table first: changing the load connection clears it.",
      "Predict the efficiency from the open and short-circuit tests and compare.",
    ],
  },
  {
    id: "core",
    label: "Separating the core losses",
    controls: [{ id: "f", label: "Supply frequency (the voltage follows, keeping V/f constant)", unit: "Hz", min: 0, max: T.core.fHigh, step: 1, start: 0, supply: true }],
    meters: [
      { id: "freq", label: "Frequency meter", unit: "Hz", digits: 0 }, { id: "v", label: "Voltmeter", unit: "V", digits: 1 },
      { id: "p", label: "Wattmeter (core loss)", unit: "W", digits: 2 },
    ],
    columns: [{ key: "freq", label: "f (Hz)" }, { key: "v", label: "V (V)" }, { key: "p", label: "Pc (W)" }],
    solve: ({ values: { f } }) => ({
      meters: { freq: f, v: (T.v1 * f) / T.f, p: coreLoss(f) },
      note: f > 0 && f < T.core.fLow ? `Take the readings between ${T.core.fLow} and ${T.core.fHigh} Hz.` : undefined,
    }),
    graphs: [{ title: "Core loss per cycle against frequency", x: { key: "freq", label: "f (Hz)" },
      y: [{ key: "pcf", label: "Pc / f (W/Hz)", of: (d) => Number(d.p) / Number(d.freq) }] }],
    results: [
      { id: "k1", label: "k1 in Pc = k1 f + k2 f²", expected: () => T.core.k1, method: "Pc / f = k1 + k2 f is a straight line: k1 is where it meets f = 0." },
      { id: "k2", label: "k2 in Pc = k1 f + k2 f²", expected: () => T.core.k2, method: "k2 is the slope of Pc / f against f." },
      { id: "ph", label: "Hysteresis loss at 50 Hz (W)", expected: () => T.core.k1 * 50, method: "Ph = k1 f." },
      { id: "pe", label: "Eddy-current loss at 50 Hz (W)", expected: () => T.core.k2 * 2500, method: "Pe = k2 f²." },
    ],
    steps: [
      "The secondary is open. Keep the supply at zero and switch on.",
      "Record the core loss at several frequencies from 25 to 60 Hz. The voltage follows the frequency, so the flux stays the same.",
      "Plot Pc / f against f and read k1 and k2 from the straight line.",
    ],
  },
];

// The bank.

const CONNECTIONS: [string, string][] = [["yy", "Star-star (Y-Y)"], ["dd", "Delta-delta (Δ-Δ)"], ["yd", "Star-delta (Y-Δ)"], ["dy", "Delta-star (Δ-Y)"]];
const conn = { id: "conn", label: "Connection (high voltage first)", choices: CONNECTIONS };
const STAR = (o: Options) => o.conn.startsWith("y");
const DELTA = (o: Options) => o.conn.startsWith("d");
const primaryOf = (s: Settings) => (s.options.conn.startsWith("y") ? s.values.vy : s.values.vd);
const ratedLine = (o: Options) => (o.conn.startsWith("y") ? BANK.hvStar : BANK.hvDelta);
const fullVariacs = (top: number) => [
  variac("vy", "Three-phase variac (line voltage)", Math.round(BANK.hvStar * top), 1, STAR),
  variac("vd", "Three-phase variac (line voltage)", Math.round(BANK.hvDelta * top), 1, DELTA),
];
const bankMeters = (digits: number) => [
  { id: "v1", label: "Line voltmeter, primary", unit: "V", digits },
  { id: "vPhase", label: "Phase voltmeter, primary", unit: "V", digits },
  { id: "i1", label: "Line ammeter, primary", unit: "A", digits: 3 },
  { id: "w1", label: "Wattmeter W1", unit: "W", digits: 1 }, { id: "w2", label: "Wattmeter W2", unit: "W", digits: 1 },
];
const phaseTrip = (line: number, conn: string, side: 0 | 1) =>
  overload(phaseCurrent(line, connectionOf(conn)[side ? "secondary" : "primary"]), side ? T.i2 : T.i1,
    side ? "The current in a low-voltage winding" : "The current in a high-voltage winding");
const totalPower = { title: "", x: { key: "v1", label: "V1 (V)" } };
const total = (d: Record<string, number | string>) => Number(d.w1) + Number(d.w2);

const output = (d: Record<string, number | string>, o: Options) =>
  Math.sqrt(3) * Number(d.v2) * Number(d.i2) * powerFactor(o.load as LoadKind);

const bankEfficiency = (x: number, kind: LoadKind) => {
  const { core, copper } = ratedLosses();
  return 100 * predicted(x, powerFactor(kind), 3 * core, 3 * copper, 3 * T.va);
};

const three: PartSpec[] = [
  {
    id: "ratio",
    label: "Transformation ratio",
    options: [conn],
    controls: fullVariacs(1),
    meters: [{ id: "v1", label: "Line voltmeter, primary", unit: "V", digits: 1 }, { id: "v2", label: "Line voltmeter, secondary", unit: "V", digits: 1 }],
    columns: [{ key: "v1", label: "V1 line (V)" }, { key: "v2", label: "V2 line (V)" }],
    solve: (s) => {
      const at = bankOpen(primaryOf(s), connectionOf(s.options.conn));
      return { meters: { v1: at.v1, v2: at.v2 } };
    },
    results: [{ id: "k", label: "Line voltage ratio V1 / V2 of this connection", expected: ({ options }) => {
        const at = bankOpen(ratedLine(options), connectionOf(options.conn));
        return at.v1 / at.v2;
      }, method: "Divide the primary line voltage by the secondary line voltage. In star the line voltage is √3 times the winding's; in delta they are the same." }],
    steps: [
      "Choose a connection. With the variac at zero, switch on and raise it to the rated line voltage.",
      "Record, work out the line voltage ratio, then switch off and take the next of the four connections.",
    ],
  },
  {
    id: "noload",
    label: "No-load test",
    options: [conn],
    controls: fullVariacs(1.2),
    meters: [...bankMeters(1), { id: "v2", label: "Line voltmeter, secondary (open)", unit: "V", digits: 1 }],
    columns: [{ key: "v1", label: "V1 line (V)" }, { key: "vPhase", label: "V1 phase (V)" }, { key: "i1", label: "I0 (A)" },
      { key: "w1", label: "W1 (W)" }, { key: "w2", label: "W2 (W)" }],
    solve: (s) => {
      const at = bankOpen(primaryOf(s), connectionOf(s.options.conn));
      return { meters: { ...at }, trip: phaseTrip(at.i1, s.options.conn, 0) };
    },
    graphs: [
      { ...totalPower, title: "Exciting current against voltage", y: [{ key: "i1", label: "I0 (A)" }] },
      { ...totalPower, title: "No-load power against voltage", y: [{ key: "poc", label: "W1 + W2 (W)", of: total }] },
      { ...totalPower, title: "No-load power factor against voltage",
        y: [{ key: "pf", label: "cos φ0", of: (d) => total(d) / (Math.sqrt(3) * Number(d.v1) * Number(d.i1)) }] },
    ],
    results: [
      { id: "poc", label: "No-load loss at rated voltage (W)", expected: ({ options }) => bankOpen(ratedLine(options), connectionOf(options.conn)).p,
        method: "Add the two wattmeters, with their signs: Poc = W1 + W2." },
      { id: "pf", label: "No-load power factor at rated voltage", expected: ({ options }) => bankOpen(ratedLine(options), connectionOf(options.conn)).pf,
        method: "cos φ0 = Poc / (√3 V I), with V and I the line values. This is the same as Poc / (3 V I) with the phase values." },
    ],
    steps: [
      "Leave the secondary open. With the variac at zero, switch on.",
      "Raise the voltage from half to 1.2 times rated, recording at each step. One wattmeter may read backwards: record it with its sign.",
      "Plot the current, the power and the power factor against voltage.",
    ],
  },
  {
    id: "short",
    label: "Short-circuit test",
    options: [conn],
    controls: [variac("vy", "Three-phase variac (line voltage)", 35, 0.1, STAR), variac("vd", "Three-phase variac (line voltage)", 20, 0.01, DELTA)],
    meters: bankMeters(2),
    columns: [{ key: "v1", label: "V line (V)" }, { key: "vPhase", label: "V phase (V)" }, { key: "i1", label: "I line (A)" },
      { key: "w1", label: "W1 (W)" }, { key: "w2", label: "W2 (W)" }],
    solve: (s) => {
      const at = bankShort(primaryOf(s), connectionOf(s.options.conn));
      return { meters: { ...at }, trip: phaseTrip(at.i1, s.options.conn, 0) };
    },
    graphs: [{ title: "Short-circuit power against current", x: { key: "i1", label: "I line (A)" }, y: [{ key: "psh", label: "W1 + W2 (W)", of: total }] }],
    results: [
      { id: "req", label: "Equivalent resistance of one phase, seen from high voltage (Ω)", expected: () => T.r1 + T.r2,
        method: "Rsh = Psh / (3 Iph²), with Iph the current in one winding: the line current in star, the line current / √3 in delta." },
      { id: "xeq", label: "Equivalent reactance of one phase, seen from high voltage (Ω)", expected: () => T.x1 + T.x2,
        method: "Zsh = Vph / Iph, then Xsh = √(Zsh² − Rsh²)." },
      { id: "pf", label: "Short-circuit power factor", expected: () => shortCircuit(5).pf, method: "cos φsh = Psh / (√3 Vline Iline)." },
    ],
    steps: [
      "Short-circuit the secondary with the variac at zero.",
      "Switch on and raise the voltage until the current is 0.5, 0.75 and 1.0 times rated, recording at each.",
      "Work out the resistance, reactance and power factor of one phase.",
    ],
  },
  {
    id: "load",
    label: "Load test",
    options: [conn, { id: "load", label: "Load", choices: [["r", "Resistive"], ["lead", "Capacitive, 0.7 leading"]] }],
    controls: [...fullVariacs(1.05), { id: "share", label: "Load, as a share of rated current", unit: "", min: 0, max: 1.4, step: 0.05, start: 0 }],
    meters: [...bankMeters(1), { id: "v2", label: "Line voltmeter, secondary", unit: "V", digits: 1 }, { id: "i2", label: "Line ammeter, secondary", unit: "A", digits: 2 }],
    columns: [{ key: "v1", label: "V1 (V)" }, { key: "i1", label: "I1 (A)" }, { key: "w1", label: "W1 (W)" }, { key: "w2", label: "W2 (W)" },
      { key: "v2", label: "V2 (V)" }, { key: "i2", label: "I2 (A)" }],
    solve: (s) => {
      const at = bankLoad(primaryOf(s), s.values.share, s.options.load as LoadKind, connectionOf(s.options.conn));
      return { meters: { ...at }, trip: phaseTrip(at.i2, s.options.conn, 1) };
    },
    graphs: [
      { title: "Secondary voltage against load current", x: { key: "i2", label: "I2 (A)" }, y: [{ key: "v2", label: "V2 (V)" }] },
      { title: "Efficiency against output power",
        x: { key: "p2", label: "P2 (W)", of: (d, o) => output(d, o) },
        y: [{ key: "eff", label: "η (%)", of: (d, o) => (100 * output(d, o)) / total(d) }] },
    ],
    results: [0.25, 0.5, 0.75, 1].map((x): Result => ({
      id: `eff${x * 100}`,
      label: `Efficiency at β = ${x} with this load's power factor (%)`,
      expected: ({ options }) => bankEfficiency(x, options.load as LoadKind),
      method: "η = 1 − (β² Psh + Poc) / (β S cos φ + β² Psh + Poc), with S the three-phase rating, Poc the no-load loss and Psh the short-circuit loss at rated current.",
    })),
    steps: [
      "Choose the connection and the load. With the variac at zero, switch on and raise it to the rated line voltage.",
      "Record with no load, then increase the load in steps up to rated current.",
      "Plot the secondary voltage against load current, and work out the efficiency from the losses.",
    ],
  },
];

// Connection groups.

/** The group on the bench: the one chosen, or the hidden one this seed picks. */
export const groupOn = (options: Options, seed: number) =>
  options.mode === "hidden" ? ALL_GROUPS[Math.abs(seed) % ALL_GROUPS.length] : Number(options.group);
/** Whether this seed's unmarked single-phase unit has its secondary the other way round. */
export const reversedUnit = (seed: number) => Math.abs(seed) % 2 === 1;

const TERMINAL_1: Result = {
  id: "x", label: "Secondary terminal 1 is", choices: [["X1", "X1 (same polarity as H1)"], ["X2", "X2 (opposite to H1)"]],
  expected: ({ seed }) => (reversedUnit(seed) ? "X2" : "X1"), method: "",
};

const groups: PartSpec[] = [
  {
    id: "dc",
    unit: "single",
    label: "DC polarity test",
    controls: [],
    toggles: [{ id: "s", open: "Switch open", closed: "Switch closed" }],
    meters: [{ id: "kick", label: "Centre-zero voltmeter on terminals 1 and 2, as the switch closes", unit: "V", digits: 1 }],
    columns: [{ key: "s", label: "Primary switch" }, { key: "kick", label: "Kick (V)" }, { key: "way", label: "Pointer" }],
    solve: ({ toggles, seed }) => {
      // The kick is what the pointer does while the switch closes; its size is only a picture.
      const kick = toggles.s ? 3 * dcKick(reversedUnit(seed)) : 0;
      return {
        meters: { kick },
        row: { way: kick > 0 ? "up scale" : kick < 0 ? "backwards" : "at rest" },
        note: kick === 0 ? undefined : kick > 0 ? "The pointer kicks up scale as the switch closes." : "The pointer kicks backwards as the switch closes.",
      };
    },
    results: [{ ...TERMINAL_1, method: "The + of the voltmeter is on terminal 1 and the + of the battery on H1. A kick up scale means terminal 1 has the polarity of H1: it is X1." }],
    steps: [
      "A battery and a switch are on H1-H2, and the voltmeter, + on terminal 1, on the secondary.",
      "Switch on, close the switch and watch which way the pointer kicks. Record it.",
      "Say whether terminal 1 is X1 or X2.",
    ],
  },
  {
    id: "ac",
    unit: "single",
    label: "AC polarity test",
    controls: [variac("v", "Variac on H1-H2", T.v1, 1)],
    meters: [{ id: "v1", label: "Voltmeter V1, on H1-H2", unit: "V", digits: 1 }, { id: "v", label: "Voltmeter V2, from H2 to terminal 2", unit: "V", digits: 1 }],
    columns: [{ key: "v1", label: "V1 (V)" }, { key: "v", label: "V2 (V)" }],
    solve: ({ values, seed }) => ({ meters: { v1: values.v, v: acPolarity(values.v, reversedUnit(seed)) } }),
    results: [{ ...TERMINAL_1, method: "H1 is joined to terminal 1. If V2 is less than V1 the two voltages are opposing, so terminal 1 is X1. If V2 is greater, terminal 1 is X2." }],
    steps: [
      "H1 is joined to terminal 1. With the variac at zero, switch on and raise it to the rated voltage.",
      "Compare V2 with V1 and say whether terminal 1 is X1 or X2.",
    ],
  },
  {
    id: "group",
    label: "Connection group",
    options: [
      { id: "mode", label: "Transformer", choices: [["known", "I choose the group"], ["hidden", "Unknown group: identify it"]] },
      { id: "group", label: "Group", choices: ALL_GROUPS.map((g): [string, string] => [String(g), groupName(g)]), show: (o) => o.mode === "known" },
    ],
    controls: [variac("v", "Three-phase variac on U, V, W (line voltage)", BANK.hvStar, 1)],
    meters: [
      { id: "vh", label: "Line voltmeter U-V", unit: "V", digits: 1 }, { id: "vl", label: "Line voltmeter u-v", unit: "V", digits: 1 },
      { id: "vV", label: "Voltmeter v to V", unit: "V", digits: 1 }, { id: "vW", label: "Voltmeter v to W", unit: "V", digits: 1 },
      { id: "wV", label: "Voltmeter w to V", unit: "V", digits: 1 }, { id: "wW", label: "Voltmeter w to W", unit: "V", digits: 1 },
    ],
    columns: [{ key: "vh", label: "U-V (V)" }, { key: "vl", label: "u-v (V)" }, { key: "vV", label: "vV (V)" }, { key: "vW", label: "vW (V)" },
      { key: "wV", label: "wV (V)" }, { key: "wW", label: "wW (V)" }],
    solve: ({ options, values, seed }) => {
      const at = groupVoltages(groupOn(options, seed));
      const share = values.v / BANK.hvStar;
      return { meters: { vh: at.hv * share, vl: at.lv * share, vV: at.vV * share, vW: at.vW * share, wV: at.wV * share, wW: at.wW * share } };
    },
    results: [
      { id: "k", label: "Line voltage ratio K = V(UV) / V(uv)", expected: ({ options, seed }) => {
          const at = groupVoltages(groupOn(options, seed));
          return at.hv / at.lv;
        }, method: "Divide the U-V reading by the u-v reading." },
      { id: "is", label: "The connection group is", choices: ALL_GROUPS.map((g): [string, string] => [String(g), groupName(g)]),
        show: (o) => o.mode === "hidden", expected: ({ options, seed }) => String(groupOn(options, seed)),
        method: "With U joined to u, draw the high-voltage triangle, then place v and w so that their distances to V and W are the four readings. The angle of u-v behind U-V, in steps of 30°, is the clock number. The u-v reading tells delta (the smaller) from star." },
    ],
    steps: [
      "U is joined to u. With the variac at zero, switch on and raise it to the rated line voltage.",
      "Record the readings, and compare vV, vW, wV and wW with the formulas of the manual.",
      "Then choose the unknown transformer, record again, and identify its group from the readings alone.",
    ],
  },
];

// Parallel operation.

const LOAD_SIDE = { bus: PARALLEL.bus };
const pairAt = (s: Settings, sw2: boolean, load?: number) =>
  paralleled({ tapped: s.options.tap === "tapped", reversed: s.options.polarity === "reversed", sw2, load, ...LOAD_SIDE });
const onPair = (options: Options) => ({ tapped: options.tap === "tapped", reversed: options.polarity === "reversed", ...LOAD_SIDE });
/** Across SW2 when two banks whose secondaries are 30° apart have equal line voltages. */
export const shiftedVoltage = () => 2 * BANK.lvStar * Math.sin(Math.PI / 12);
const SHIFT_TEXT = "Bank A is star-star and bank B is star-delta, so their secondary voltages are 30° apart. No tap can make that " +
  "difference vanish: closing SW2 would drive a large circulating current through both banks. It is not closed.";

const parallelPart: PartSpec = {
  id: "parallel",
  label: "Two transformers in parallel",
  options: [
    { id: "pair", label: "Connections", choices: [["same", "A and B connected alike"], ["yd", "Three-phase banks: A star-star, B star-delta"]] },
    { id: "polarity", label: "B's secondary leads", choices: [["right", "As A's"], ["reversed", "Crossed over"]] },
    { id: "tap", label: "B's tapping", choices: [["equal", `${PARALLEL.b.equal[0]}/${PARALLEL.b.equal[1]} V`], ["tapped", `${PARALLEL.b.tapped[0]}/${PARALLEL.b.tapped[1]} V`]] },
  ],
  controls: [{ id: "rl", label: "Load resistance", unit: "Ω", min: 5, max: 60, step: 0.05, start: PARALLEL.load }],
  toggles: [
    { id: "sw2", open: "SW2 open", closed: "SW2 closed" },
    { id: "sw3", open: "Load switch open", closed: "Load switch closed" },
  ],
  meters: [
    { id: "v", label: "Load-side voltmeter", unit: "V", digits: 1 }, { id: "vsw", label: "Voltmeter across SW2", unit: "V", digits: 1 },
    { id: "ia", label: "Ammeter, transformer A", unit: "A", digits: 2 }, { id: "ib", label: "Ammeter, transformer B", unit: "A", digits: 2 },
    { id: "il", label: "Ammeter, load", unit: "A", digits: 2 },
  ],
  columns: [{ key: "sw2", label: "SW2" }, { key: "vsw", label: "Across SW2 (V)" }, { key: "v", label: "V (V)" }, { key: "ia", label: "IA (A)" },
    { key: "ib", label: "IB (A)" }, { key: "il", label: "IL (A)" }],
  solve: (s) => {
    const closed = !!s.toggles.sw2;
    const at = pairAt(s, closed, s.toggles.sw3 ? s.values.rl : undefined);
    const vsw = s.options.pair === "yd" && !closed ? shiftedVoltage() : at.sw2;
    const most = Math.max(at.ia, at.ib);
    const trip = closed && s.options.polarity === "reversed"
      ? {
        code: "parallel-polarity",
        text: `B's secondary leads are crossed, so the two voltages add around the loop instead of cancelling. A circulating ` +
          `current of about ${Math.round(most)} A flowed and the breaker opened. Switch on again only after putting the leads ` +
          "right, and check that the voltmeter across SW2 reads nearly zero before you close it.",
      }
      : overload(most, T.i2, "A transformer's current");
    return { meters: { v: at.v, vsw, ia: at.ia, ib: at.ib, il: at.il }, trip };
  },
  interlock: ({ toggles }) =>
    toggles.sw2 || toggles.sw3 ? { code: "switches-open", text: "Open SW2 and the load switch before you close SW1." } : undefined,
  refuse: (toggle, { options }) => (toggle === "sw2" && options.pair === "yd" ? { code: "parallel-phase-shift", text: SHIFT_TEXT } : undefined),
  graphs: [{ title: "Load sharing", x: { key: "il", label: "IL (A)" }, y: [{ key: "ia", label: "IA (A)" }, { key: "ib", label: "IB (A)" }] }],
  results: [
    { id: "vsw", label: "Voltage across SW2 before closing it, with no load (V)", absolute: 0.1, show: (o) => o.pair === "same",
      expected: ({ options }) => paralleled({ ...onPair(options), sw2: false }).sw2,
      method: "With no load, it is the difference of the two secondary voltages, or their sum if the leads are crossed." },
    { id: "circ", label: "Circulating current after closing SW2, with no load (A)", absolute: 0.05,
      show: (o) => o.pair === "same" && o.polarity === "right",
      expected: ({ options }) => paralleled({ ...onPair(options), sw2: true }).ia,
      method: "I = (E_B − E_A) / |Z_A + Z_B|, both impedances referred to the load side: divide each by its own ratio squared." },
    { id: "ia", label: `Current of A with a load of ${PARALLEL.load} Ω (A)`, show: (o) => o.pair === "same" && o.polarity === "right",
      expected: ({ options }) => paralleled({ ...onPair(options), sw2: true, load: PARALLEL.load }).ia,
      method: "Close SW2 and the load switch, set the load and read the ammeter. With equal ratios, IA / IB = |Z_B| / |Z_A|." },
    { id: "ib", label: `Current of B with a load of ${PARALLEL.load} Ω (A)`, show: (o) => o.pair === "same" && o.polarity === "right",
      expected: ({ options }) => paralleled({ ...onPair(options), sw2: true, load: PARALLEL.load }).ib,
      method: "Close SW2 and the load switch, set the load and read the ammeter. With equal ratios, IA / IB = |Z_B| / |Z_A|." },
  ],
  steps: [
    "Close SW1 (Switch on) with SW2 and the load switch open.",
    "Read the voltmeter across SW2. Only if it reads nearly zero, or a small difference, close SW2, and read the circulating current.",
    "Close the load switch and reduce the load resistance in steps, recording IA, IB and IL.",
    "Repeat with B on its other tapping. See also what crossed leads and a star-delta partner do.",
  ],
};

export const TRANSFORMERS: Experiment[] = [
  { id: "machines-1", title: "Single-phase transformer tests", objective: "Find a transformer's equivalent circuit, efficiency and regulation from its tests.",
    nameplate: NAMEPLATE, safety: SAFETY.transformer, parts: single },
  { id: "machines-2", title: "Three-phase transformer tests", objective: "Compare the four connections of a transformer bank and find its efficiency.",
    nameplate: BANK_NAMEPLATE, safety: SAFETY.transformer, parts: three },
  { id: "machines-3", title: "Transformer connection groups", objective: "Find the phase shift between the two sides of a transformer by voltmeter readings.",
    nameplate: BANK_NAMEPLATE, safety: SAFETY.transformer, parts: groups },
  { id: "machines-4", title: "Parallel operation of transformers", objective: "Connect two transformers in parallel and find how they share a load.",
    nameplate: [...NAMEPLATE.slice(0, 3), ["Transformer A", `${PARALLEL.a.ratio.join("/")} V, Z = ${PARALLEL.a.r} + j${PARALLEL.a.x} Ω at HV`],
      ["Transformer B", `${PARALLEL.b.equal.join("/")} V (tap ${PARALLEL.b.tapped.join("/")} V), Z = ${PARALLEL.b.r} + j${PARALLEL.b.x} Ω at HV`]],
    safety: SAFETY.transformer, parts: [parallelPart] },
];
