// A Wheatstone bridge with a centre-zero galvanometer, worked out from the bridge
// equations. A teaching illustration, not a circuit simulation.

import { format } from "../units";
import { ohmsOf, type Dials } from "./decadeBox";
import { ease } from "./needle";
import type { Task } from "./tasks";
import type { Stage } from "./timeline";

export interface Bridge {
  /** R3, the decade box. */
  dials: Dials;
  /** The 4.7 kΩ resistor in series with the galvanometer is in use. */
  protection: boolean;
  unknown: 0 | 1;
}

export const START: Bridge = { dials: [0, 2, 0, 0], protection: true, unknown: 0 };

export const SUPPLY = 6;
export const R1 = 100;
export const R2 = 100;
export const UNKNOWNS = [237, 512] as const;
export const COIL = 970;
export const PROTECTION = 4700;
/** The current that moves the pointer to either end of the scale. */
export const FULL = 0.15e-3;
/** Twice that, without protection, does damage. */
const LIMIT = 0.3e-3;
/** One small division of the scale. */
export const DIVISION = 0.01e-3;

/**
 * The current through the galvanometer, positive from the R2-R4 side to the R1-R3 side, which moves the
 * pointer to the right. The bridge seen from the galvanometer is one source and one resistance (Thévenin).
 */
export function amps(b: Bridge): number {
  const [r3, r4] = [ohmsOf(b.dials), UNKNOWNS[b.unknown]];
  const open = SUPPLY * (r4 / (R2 + r4) - r3 / (R1 + r3));
  const inside = (R1 * r3) / (R1 + r3) + (R2 * r4) / (R2 + r4);
  return open / (inside + COIL + (b.protection ? PROTECTION : 0));
}

/** The pointer's place, as a share of the scale; 0.5 is zero. */
export const pointer = (b: Bridge) => 0.5 + amps(b) / (2 * FULL);

/** Where the pointer stands, in words. */
export function told(b: Bridge): string {
  const divisions = amps(b) / DIVISION;
  const side = divisions > 0 ? "right" : "left";
  if (Math.abs(divisions) > FULL / DIVISION) return `past the ${side} end of the scale`;
  if (divisions === 0) return "at zero";
  const size = Math.abs(divisions);
  return `${size < 0.1 ? "a hair" : `${size.toFixed(1)} divisions`} ${side} of zero`;
}

export function faultOf(b: Bridge): string | undefined {
  const now = Math.abs(amps(b));
  if (b.protection || now <= LIMIT) return undefined;
  return `${format(now, "A")} flows through a galvanometer made for 0.15 mA. The pointer slams into its stop and bends, and the ` +
    "coil's fine wire can burn. Put the protection resistor in before you change the bridge, and take it out only close to balance.";
}

export const recover = (b: Bridge): Bridge => ({ ...b, protection: true });

const direction = (b: Bridge) => `The pointer is ${told(b)}: R3 is too ${amps(b) > 0 ? "low" : "high"}.`;

function balanced(b: Bridge): true | string {
  if (b.protection)
    return Math.abs(amps(b)) < DIVISION
      ? "Close. With the protection in, the pointer hardly shows the last few ohms. Take it out."
      : `${direction(b)} Come closer before you take the protection out.`;
  return amps(b) === 0 || direction(b);
}

export const TASKS: Task<Bridge>[] = [
  {
    text: "With the protection resistor in, bring the pointer to within half a division of zero.",
    check: (b) => {
      if (!b.protection) return "The protection resistor is out. Put it in.";
      return Math.abs(amps(b)) <= DIVISION / 2 || direction(b);
    },
  },
  {
    text: "Take the protection out and balance the bridge exactly for unknown 1. R3 then equals R4.",
    check: (b) => (b.unknown !== 0 ? "Connect unknown 1." : balanced(b)),
  },
  {
    text: "Find unknown 2 the same way.",
    check: (b) => (b.unknown !== 1 ? "Put the protection back in, then connect unknown 2." : balanced(b)),
  },
];

// --- How it works: a coil in a magnet's field ------------------------------------

export const COIL_STAGES: Stage[] = [
  { seconds: 4, text: "A coil of fine wire can turn between the poles of a magnet. A pointer is fixed to it, and springs hold it at zero." },
  { seconds: 5, text: "A current in the coil makes a force on each side of it, one up and one down. The coil turns." },
  { seconds: 5, text: "The springs pull back harder the further it turns, so a larger current moves the pointer further." },
  { seconds: 5, text: "Reverse the current and both forces reverse. The pointer goes to the other side." },
  { seconds: 5, text: "In a balanced bridge both middle points have the same voltage. No current, so the pointer stays at zero." },
];

const TURNS = [0, 0.4, 0.85, -0.85, 0];

/** The current in the animation's coil, from -1 to 1. The pointer follows it. */
export const film = (stage: number, progress: number) => ease(TURNS[Math.max(0, stage - 1)], TURNS[stage], progress);
