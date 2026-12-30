// An analogue ammeter and voltmeter on 10 V, 1 kΩ and 2.2 kΩ in series. Both are the
// same moving coil, so each has the resistance its range gives it, and that is part of
// the circuit. A teaching illustration, not a circuit simulation.

import { format } from "../units";
import { ease } from "./needle";
import type { Task } from "./tasks";
import type { Stage } from "./timeline";

/** In line, across one of the resistors, or across the supply. */
export type Place = "off" | "loop" | "r1" | "r2" | "supply";
export const PLACES: [Place, string][] = [
  ["off", "nothing"], ["loop", "in line, in the loop"], ["r1", "across the 1 kΩ"], ["r2", "across the 2.2 kΩ"], ["supply", "across the supply"],
];

export type Name = "ammeter" | "voltmeter";
/** Full scale, in mA or V, highest first. */
export const RANGES: Record<Name, readonly number[]> = { ammeter: [50, 5, 1], voltmeter: [50, 10, 1] };
export const UNITS: Record<Name, string> = { ammeter: "mA", voltmeter: "V" };
/** Small divisions on every scale. */
export const DIVISIONS = 50;

export interface Meter {
  place: Place;
  range: number;
  /** The − terminal is on the side towards the supply's +. */
  reversed: boolean;
  /** What the student read, as typed. */
  read: string;
}

export interface Bench {
  ammeter: Meter;
  voltmeter: Meter;
  /** The last meter that was driven backwards: the one to put right. */
  backwards?: Name;
}

const OFF: Meter = { place: "off", range: 50, reversed: false, read: "" };
export const START: Bench = { ammeter: OFF, voltmeter: OFF };

export const SUPPLY = 10;
const R1 = 1000;
const R2 = 2200;

/** The moving coil in both: full scale at 0.1 mA, and 1 kΩ. */
export const COIL = { amps: 1e-4, ohms: 1000 };

/** The resistance of a whole meter: the coil with its shunt, or with its series resistor. */
export const ohmsOf = (name: Name, range: number) =>
  name === "ammeter" ? (COIL.amps * COIL.ohms) / (range / 1000) : range / COIL.amps;

/** The current in the loop, and what each meter measures, in A and V. Reversed leads give a minus sign. */
export function solve(b: Bench): { loop: number; r1: number; r2: number; ammeter: number; voltmeter: number } {
  const own = { ammeter: ohmsOf("ammeter", b.ammeter.range), voltmeter: ohmsOf("voltmeter", b.voltmeter.range) };
  const names: Name[] = ["ammeter", "voltmeter"];
  const across = (ohms: number, place: Place) =>
    1 / names.reduce((sum, n) => sum + (b[n].place === place ? 1 / own[n] : 0), 1 / ohms);
  const [r1, r2] = [across(R1, "r1"), across(R2, "r2")];
  const loop = SUPPLY / (r1 + r2 + names.reduce((sum, n) => sum + (b[n].place === "loop" ? own[n] : 0), 0));
  const volts = (n: Name) => {
    const size = { off: 0, loop: loop * own[n], r1: loop * r1, r2: loop * r2, supply: SUPPLY }[b[n].place];
    return b[n].reversed ? -size : size;
  };
  return { loop, r1: loop * r1, r2: loop * r2, ammeter: volts("ammeter") / own.ammeter, voltmeter: volts("voltmeter") };
}

/** What a meter is driven to, in the unit of its scale. */
export const measured = (b: Bench, name: Name) => solve(b)[name] * (name === "ammeter" ? 1000 : 1);
/** The same as a share of the scale. */
export const share = (b: Bench, name: Name) => measured(b, name) / b[name].range;

const isBackwards = (b: Bench, name: Name) => share(b, name) < -0.001;

/** Changes one meter, and remembers the one that is driven backwards. */
export function change(b: Bench, name: Name, to: Partial<Meter>): Bench {
  const next = { ...b, [name]: { ...b[name], ...to } };
  return isBackwards(next, name) ? { ...next, backwards: name } : next;
}

/** Both meters connected and one of them reversed: the ammeter first, then each in turn. */
export function reverseOne(b: Bench): Bench {
  const backwards: Name = b.backwards === "ammeter" ? "voltmeter" : "ammeter";
  return {
    ammeter: { ...b.ammeter, place: "loop", range: 5, reversed: backwards === "ammeter" },
    voltmeter: { ...b.voltmeter, place: "r2", range: 10, reversed: backwards === "voltmeter" },
    backwards,
  };
}

/** Further past the end of the scale than this many times over, the meter is damaged. */
const TOO_FAR = 2;

function broken(b: Bench): { name: Name; text: string } | undefined {
  const { place, range } = b.ammeter;
  const own = format(ohmsOf("ammeter", range), "Ω");
  if (place === "supply")
    return {
      name: "ammeter",
      text: `The ammeter has only ${own}. Across the supply it is a short circuit: ${format(Math.abs(solve(b).ammeter), "A")} tries to ` +
        "flow and burns the meter. An ammeter goes in line, never across.",
    };
  if (place === "r1" || place === "r2")
    return {
      name: "ammeter",
      text: `The ammeter has only ${own}. Across a resistor it is an easy way round it: the current avoids the resistor, the circuit ` +
        "changes, and the reading is not the current you wanted. With less left in the loop to limit it, the current can burn the meter. Put it in line.",
    };
  for (const name of ["ammeter", "voltmeter"] as const) {
    const times = Math.abs(share(b, name));
    if (times > TOO_FAR)
      return {
        name,
        text: `The ${name} is driven to ${times.toFixed(1)} times its full scale on the ${b[name].range} ${UNITS[name]} range. The pointer hits its ` +
          "stop and bends, and the coil can burn. Start on the highest range and come down.",
      };
  }
  return undefined;
}

export const faultOf = (b: Bench) => broken(b)?.text;

/** Takes the meter in trouble out of the circuit, on its highest range. */
export function recover(b: Bench): Bench {
  const name = broken(b)?.name;
  return name ? { ...b, [name]: { ...b[name], place: "off", range: RANGES[name][0] } } : b;
}

/** What is wrong with how the meters are connected. */
export function noteOf(b: Bench): string | undefined {
  const now = solve(b);
  if (b.voltmeter.place === "loop")
    return `The voltmeter is in line, and it has ${format(ohmsOf("voltmeter", b.voltmeter.range), "Ω")}. It takes ` +
      `${format(Math.abs(now.voltmeter), "V")} of the 10 V, and only ${format(now.loop, "A")} is left in the loop. The resistors get almost nothing: the circuit has stopped working.`;
  const back = (["ammeter", "voltmeter"] as const).filter((n) => isBackwards(b, n));
  if (back.length)
    return `The pointer of the ${back.join(" and the ")} is pressed against the left stop: the current goes in at the − terminal.`;
  return undefined;
}

/** What was typed, accepting a comma for the point. */
const typed = (text: string) => (text.trim() === "" ? NaN : Number(text.trim().replace(",", ".")));

/** The last steps of a measurement: a range that fits, the leads, and the reading itself. */
function readOff(b: Bench, name: Name, range: number, what: string): true | string {
  const [meter, unit] = [b[name], UNITS[name]];
  if (meter.range !== range) return `On the ${meter.range} ${unit} range the pointer hardly moves. Come down to the lowest range that still holds the ${what}.`;
  if (meter.reversed) return "The pointer is against the left stop. Swap the leads.";
  const small = range / DIVISIONS;
  const answer = typed(meter.read);
  if (Number.isNaN(answer)) return `Now read the scale, and type the ${what} in ${unit}.`;
  // Within one small division, as by eye.
  return Math.abs(answer - measured(b, name)) <= small + 1e-9 ||
    `The pointer is not at ${answer} ${unit}. On this range one small division is ${small} ${unit}.`;
}

export const TASKS: Task<Bench>[] = [
  {
    text: "Measure the current in the circuit, and type your reading.",
    check: (b) => {
      if (b.ammeter.place !== "loop") return "Connect the ammeter so that the whole current passes through it: in line.";
      if (b.voltmeter.place === "loop") return "The voltmeter is in line too, and almost stops the current. Take it out of the loop.";
      return readOff(b, "ammeter", 5, "current");
    },
  },
  {
    text: "Measure the voltage across the 2.2 kΩ, and type your reading.",
    check: (b) => (b.voltmeter.place !== "r2" ? "Connect the voltmeter across the 2.2 kΩ." : readOff(b, "voltmeter", 10, "voltage")),
  },
  {
    text: "Find a reversed meter and put it right.",
    check: (b) => {
      if ((["ammeter", "voltmeter"] as const).some((n) => isBackwards(b, n)))
        return "One pointer is pressed against its left stop. Swap that meter's leads, so that its + is on the side of the supply's +.";
      if (!b.backwards) return "Press “Set up a reversed meter”, then look at the two pointers.";
      return share(b, b.backwards) > 0.001 || `Connect the ${b.backwards} again, the right way round.`;
    },
  },
];

// --- How it works: one coil, two meters ------------------------------------------

export const METERS_STAGES: Stage[] = [
  { seconds: 5, text: "Both meters have the same moving coil. In this one, 0.1 mA already moves the pointer to the end of the scale." },
  { seconds: 6, text: "For an ammeter, a very small resistor goes beside the coil: a shunt. Of 5 mA, 4.9 mA goes through the shunt." },
  { seconds: 6, text: "For a voltmeter, a large resistor goes in series with the coil. It takes 10 V to push 0.1 mA through 100 kΩ." },
  { seconds: 6, text: "So the ammeter, with 20 Ω, can go in line. The voltmeter, with 100 kΩ, goes across and takes almost no current." },
];

/** The shunt that makes an ammeter of this range, in mA. */
export const shunt = (range: number) => (COIL.amps * COIL.ohms) / (range / 1000 - COIL.amps);
/** The series resistor that makes a voltmeter of this range, in V. */
export const series = (range: number) => range / COIL.amps - COIL.ohms;

/** The pointer in the animation, as a share of the scale. */
export const film = (stage: number, progress: number) => (stage === 3 ? 0.62 : ease(0, 1, progress));
