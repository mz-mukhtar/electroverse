// What a multimeter shows for its dial, its leads and a small test board: 9 V
// through a removable link, 1 kΩ and 2.2 kΩ in series, and a diode on its own.
// A teaching illustration, worked out here and not by ngspice.

import type { Task } from "./tasks";
import type { Stage } from "./timeline";

export type Dial = "off" | "vdc" | "vac" | "ohm" | "cont" | "diode" | "ma";
export type Socket = "com" | "v" | "ma";
/** P supply +, B after the link, C between the resistors, G supply −, E and F the diode's anode and cathode. */
export type Spot = "P" | "B" | "C" | "G" | "E" | "F";

export const DIALS: [Dial, string][] = [
  ["off", "OFF"], ["vdc", "V DC"], ["vac", "V AC"], ["ohm", "Ω"], ["cont", "Beep"], ["diode", "Diode"], ["ma", "mA"],
];
export const SPOTS: [Spot, string][] = [
  ["P", "supply +"], ["B", "after the link"], ["C", "between the resistors"], ["G", "supply −"],
  ["E", "diode anode"], ["F", "diode cathode"],
];
export const SOCKETS: [Socket, string][] = [["ma", "mA"], ["com", "COM"], ["v", "VΩ"]];

export interface Lead {
  socket: Socket;
  /** What its probe touches; absent when it is in the air. */
  spot?: Spot;
}

export interface Meter {
  dial: Dial;
  red: Lead;
  black: Lead;
  power: boolean;
  link: boolean;
}

export const START: Meter = { dial: "off", red: { socket: "v" }, black: { socket: "com" }, power: true, link: true };

/** Moves a lead's plug. Two plugs cannot share a socket, so the other one takes its place. */
export function plug(m: Meter, lead: "red" | "black", socket: Socket): Meter {
  const other = lead === "red" ? "black" : "red";
  const moved = { ...m, [lead]: { ...m[lead], socket } };
  return m[other].socket === socket ? { ...moved, [other]: { ...m[other], socket: m[lead].socket } } : moved;
}

const SUPPLY = 9;
const SUPPLY_OHMS = 0.5;
const SHUNT = 1; // the ammeter's own resistance
const FUSE_AMPS = 0.4;
const VOLTMETER = 1e7;
const LINK = 0.01;
const NODES: Spot[] = ["P", "B", "C", "G", "E", "F"];

/** Node voltages, with G as zero, by nodal analysis. `amps` are pushed into nodes. */
function solve(resistors: [Spot, Spot, number][], amps: Partial<Record<Spot, number>>): Record<Spot, number> {
  const free: Spot[] = NODES.filter((n) => n !== "G");
  // A whisper of leakage to G, so that a node with nothing on it still has a voltage.
  const rows = free.map((a) => [...free.map((b) => (a === b ? 1e-13 : 0)), amps[a] ?? 0]);
  for (const [a, b, ohms] of resistors)
    for (const [from, to] of [[a, b], [b, a]] as const) {
      const row = free.indexOf(from);
      if (row < 0) continue;
      rows[row][row] += 1 / ohms;
      if (to !== "G") rows[row][free.indexOf(to)] -= 1 / ohms;
    }
  for (let i = 0; i < free.length; i++) {
    const best = rows.reduce((top, r, k) => (k >= i && Math.abs(r[i]) > Math.abs(rows[top][i]) ? k : top), i);
    [rows[i], rows[best]] = [rows[best], rows[i]];
    for (let k = 0; k < free.length; k++) {
      if (k === i) continue;
      const factor = rows[k][i] / rows[i][i];
      for (let j = i; j <= free.length; j++) rows[k][j] -= factor * rows[i][j];
    }
  }
  return Object.fromEntries([["G", 0], ...free.map((n, i) => [n, rows[i][free.length] / rows[i][i]])]) as Record<Spot, number>;
}

const board = (m: Meter): [Spot, Spot, number][] => [
  ...(m.link ? [["P", "B", LINK] as [Spot, Spot, number]] : []), ["B", "C", 1000], ["C", "G", 2200],
  ...(m.power ? [["P", "G", SUPPLY_OHMS] as [Spot, Spot, number]] : []),
];
const push = (m: Meter) => (m.power ? { P: SUPPLY / SUPPLY_OHMS } : {});

const leadIn = (m: Meter, socket: Socket) => (m.red.socket === socket ? m.red : m.black.socket === socket ? m.black : undefined);

/** Current into the mA socket and out of COM. It flows whatever the dial says: the socket itself is the low-resistance path. */
function shuntAmps(m: Meter): number {
  const [from, to] = [leadIn(m, "ma")?.spot, leadIn(m, "com")?.spot];
  if (!from || !to || from === to) return 0;
  const volts = solve([...board(m), [from, to, SHUNT]], push(m));
  return (volts[from] - volts[to]) / SHUNT;
}

/** Whether this connection blows the meter's fuse. */
export const blows = (m: Meter) => Math.abs(shuntAmps(m)) > FUSE_AMPS;

export const FAULT = "The mA socket is almost a plain wire. Across the supply it is a short circuit: amperes rush through, " +
  "the meter's fuse blows, and without a good fuse the meter can burst in your hand. Measure current in series, never across a supply.";

export interface Reading {
  display: string;
  unit: string;
  beep?: boolean;
  /** Something to put right. */
  warning?: string;
}

const show = (value: number, digits = 2) => {
  const text = Math.abs(value).toFixed(digits);
  return value < 0 && Number(text) !== 0 ? `−${text}` : text;
};

export function reading(m: Meter): Reading {
  if (m.dial === "off") return { display: "", unit: "" };
  const wanted: Socket = m.dial === "ma" ? "ma" : "v";
  const [plus, minus] = [leadIn(m, wanted), leadIn(m, "com")];
  const volts = m.dial === "vdc" || m.dial === "vac";
  const unit = volts ? (m.dial === "vac" ? "V AC" : "V") : m.dial === "ma" ? "mA" : m.dial === "diode" ? "V" : "Ω";
  const nothing = volts || m.dial === "ma" ? "0.00" : "OL";
  if (!plus || !minus) {
    const name = SOCKETS.find(([s]) => s === (plus ? "com" : wanted))![1];
    return { display: nothing, unit, warning: `No lead is in the ${name} socket, which this setting needs.` };
  }
  const [a, b] = [plus.spot, minus.spot];

  if (m.dial === "ma") {
    const amps = shuntAmps(m);
    if (blows(m)) return { display: "0.00", unit };
    const pair = [a, b].sort().join("");
    return {
      display: show(amps * 1000), unit,
      warning: pair === "BP" && m.link ? "The link is still in, so the current goes through it and not through the meter. Take the link out."
        : pair === "BC" || pair === "CG" || pair === "CP" || pair === "BG"
          ? "The meter is across a part, so the current goes round it. This is not the circuit's current."
          : undefined,
    };
  }

  const live = m.power && [a, b].some((s) => s && s !== "E" && s !== "F");
  if (volts) {
    if (!a || !b) return { display: "0.00", unit };
    const found = solve(a === b ? board(m) : [...board(m), [a, b, VOLTMETER]], push(m));
    // The board has only steady voltages, so there is nothing for V AC to measure.
    return m.dial === "vac"
      ? { display: "0.00", unit, warning: live ? "This is a steady voltage. V AC shows only what alternates: use V DC." : undefined }
      : { display: show(found[a] - found[b]), unit };
  }

  if (live)
    return {
      display: "OL", unit,
      warning: "The board is powered. This setting sends the meter's own current through the part, so the reading is " +
        "meaningless and the meter can be damaged. Switch the board off first.",
    };
  if (!a || !b) return { display: "OL", unit };
  const diode = [a, b].join("") === "EF" ? 0.62 : undefined;
  const ohms = a === b ? 0 : ohmsBetween(m, a, b);
  if (m.dial === "diode") {
    // The meter pushes 1 mA and shows the voltage it needs, up to 3 V.
    if (diode) return { display: show(diode), unit };
    return ohms * 1e-3 <= 3 ? { display: show(ohms * 1e-3), unit } : { display: "OL", unit };
  }
  if (m.dial === "cont") {
    if (ohms < 50) return { display: show(ohms, 1), unit, beep: true };
    return ohms <= 600 ? { display: show(ohms, 1), unit } : { display: "OL", unit };
  }
  if (ohms > 2e7) return { display: "OL", unit };
  return ohms < 999.9 ? { display: show(ohms, 1), unit } : { display: show(ohms / 1000), unit: "kΩ" };
}

function ohmsBetween(m: Meter, a: Spot, b: Spot): number {
  const test = 1e-6;
  const volts = solve(board(m), { [a]: test, [b]: -test });
  return Math.abs(volts[a] - volts[b]) / test;
}

const touching = (m: Meter, x: Spot, y: Spot) => [m.red.spot, m.black.spot].sort().join("") === [x, y].sort().join("");

export const TASKS: Task<Meter>[] = [
  {
    text: "Measure the voltage across the 2.2 kΩ resistor, with a positive reading.",
    check: (m) => {
      if (m.dial !== "vdc") return "Turn the dial to V DC: the board runs from a 9 V DC supply.";
      if (!m.power) return "The board is switched off, so there is no voltage to measure.";
      const now = reading(m);
      if (now.warning) return now.warning;
      if (!touching(m, "C", "G")) return "Put one probe on each side of the 2.2 kΩ: between the resistors, and at supply −.";
      return now.display === "6.19" || `It reads ${now.display} V: the leads are the wrong way round.`;
    },
  },
  {
    text: "Measure the resistance of the 1 kΩ resistor.",
    check: (m) => {
      if (m.dial !== "ohm") return "Turn the dial to Ω.";
      if (m.power) return "The board is powered. Switch it off before measuring resistance.";
      const now = reading(m);
      if (now.warning) return now.warning;
      return touching(m, "B", "C") || "Put one probe on each side of the 1 kΩ: after the link, and between the resistors.";
    },
  },
  {
    text: "Measure the current the circuit draws, through the link's gap.",
    check: (m) => {
      if (m.dial !== "ma") return "Turn the dial to mA.";
      if (m.link) return "Take the link out: the meter has to become part of the loop.";
      if (!m.power) return "The board is switched off, so no current flows.";
      const now = reading(m);
      if (now.warning) return now.warning;
      if (!touching(m, "P", "B")) return "Bridge the gap: one probe at supply +, the other after the link.";
      return now.display === "2.81" || `It reads ${now.display} mA: the leads are the wrong way round.`;
    },
  },
];

// --- How it works: across for volts, in line for amperes ------------------------

export const METER_STAGES: Stage[] = [
  { seconds: 5, text: "In a loop, the same current flows everywhere. The dots show it moving." },
  { seconds: 6, text: "A voltmeter goes across a part. Its resistance is about 10 MΩ, so hardly any current turns off into it." },
  { seconds: 6, text: "An ammeter goes in line: the loop is opened and every bit of the current passes through the meter." },
  { seconds: 5, text: "An ammeter put across the supply is an easy way round. A huge current rushes through it and blows its fuse." },
];

/** How fast the dots move, in trips round per second, in the loop and in the meter's branch. */
export function flow(stage: number): { loop: number; branch: number } {
  if (stage === 1) return { loop: 0.16, branch: 0.012 };
  if (stage === 3) return { loop: 0.05, branch: 1.3 };
  return { loop: 0.16, branch: 0 };
}
