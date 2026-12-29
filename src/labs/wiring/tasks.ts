import type { LabExperiment } from "../../core/experiment";
import type { Device, Wire } from "./logic";

export interface Placed extends Device {
  x: number;
  y: number;
  /** Drawn facing left, for the switch at the far end of a run. */
  mirrored?: boolean;
}

export interface WiringTask extends LabExperiment {
  objective: string;
  steps: string[];
  devices: Placed[];
  /** Correct wirings a student can ask to see. */
  solutions: { name: string; wires: Wire[] }[];
}

const supply: Placed = { id: "S", kind: "supply", x: 0, y: 150 };
const lamp = (id: string, x: number): Placed => ({ id, kind: "lamp", x, y: 0 });
const sw = (id: string, kind: Device["kind"], x: number): Placed => ({ id, kind, x, y: 300 });
const last = (id: string, x: number): Placed => ({ ...sw(id, "twoway", x), mirrored: true });

/** Neutral to every lamp, and the bases joined together. */
const lamps = (from: string): Wire[] => [[from, "L1.p"], ["L1.p", "L2.p"], ["S.N", "L1.q"], ["L1.q", "L2.q"]];

export const TASKS: WiringTask[] = [
  {
    id: "wiring-10",
    title: "Task 10: One lamp, one switch",
    objective: "Control one lamp with a single pole single throw (one-way) switch.",
    steps: [
      "Put the switch in the live wire, so that the lamp holder is dead when the switch is off.",
      "Connect neutral straight to the lamp.",
    ],
    devices: [supply, lamp("L", 330), sw("SW1", "oneway", 330)],
    solutions: [{ name: "correct wiring", wires: [["S.L", "SW1.a"], ["SW1.b", "L.p"], ["L.q", "S.N"]] }],
  },
  {
    id: "wiring-11",
    title: "Task 11: Two lamps from two places",
    objective: "Control two lamps together from two places with two two-way switches.",
    steps: [
      "System I: neutral to the lamp shells, live to the common terminal of SW1, the two travellers between the switches, and the common terminal of SW2 to the lamp bases.",
      "System II: live and neutral to the two traveller terminals, the lamps between the two common terminals. It works, but it can leave a switched-off lamp live, so do not use it in a real installation.",
      "System III in the manual is connected the same way as system I.",
    ],
    devices: [supply, lamp("L1", 250), lamp("L2", 450), sw("SW1", "twoway", 180), last("SW2", 500)],
    solutions: [
      {
        name: "system I",
        wires: [["S.L", "SW1.com"], ["SW1.l1", "SW2.l1"], ["SW1.l2", "SW2.l2"], ...lamps("SW2.com")],
      },
      {
        name: "system II",
        wires: [
          ["S.L", "SW1.l1"], ["S.N", "SW1.l2"], ["SW1.l1", "SW2.l1"], ["SW1.l2", "SW2.l2"],
          ["SW1.com", "L1.q"], ["L1.q", "L2.q"], ["SW2.com", "L1.p"], ["L1.p", "L2.p"],
        ],
      },
    ],
  },
  {
    id: "wiring-12",
    title: "Task 12: Two lamps from three places",
    objective: "Control two lamps from three places with two two-way switches and one intermediate switch.",
    steps: [
      "Live goes to the common terminal of SW1 and neutral to the lamps.",
      "Take the two travellers of SW1 to one side of the intermediate switch SW2, and the other side of SW2 to SW3.",
      "The common terminal of SW3 feeds the lamps.",
    ],
    devices: [
      supply, lamp("L1", 260), lamp("L2", 520), sw("SW1", "twoway", 160),
      sw("SW2", "intermediate", 390), last("SW3", 620),
    ],
    solutions: [
      {
        name: "correct wiring",
        wires: [
          ["S.L", "SW1.com"], ["SW1.l1", "SW2.a1"], ["SW1.l2", "SW2.a2"],
          ["SW2.b1", "SW3.l1"], ["SW2.b2", "SW3.l2"], ...lamps("SW3.com"),
        ],
      },
    ],
  },
  {
    id: "wiring-13",
    title: "Task 13: Two lamps from four places",
    objective: "Control two lamps from four places with two two-way and two intermediate switches.",
    steps: [
      "Wire it as for three places, with a second intermediate switch between SW2 and SW4.",
    ],
    devices: [
      supply, lamp("L1", 280), lamp("L2", 560), sw("SW1", "twoway", 130), sw("SW2", "intermediate", 320),
      sw("SW3", "intermediate", 510), last("SW4", 700),
    ],
    solutions: [
      {
        name: "correct wiring",
        wires: [
          ["S.L", "SW1.com"], ["SW1.l1", "SW2.a1"], ["SW1.l2", "SW2.a2"], ["SW2.b1", "SW3.a1"],
          ["SW2.b2", "SW3.a2"], ["SW3.b1", "SW4.l1"], ["SW3.b2", "SW4.l2"], ...lamps("SW4.com"),
        ],
      },
    ],
  },
];
