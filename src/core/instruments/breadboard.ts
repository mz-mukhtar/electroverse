// A breadboard: which holes the metal clips join, and whether the parts pushed
// into it make a circuit that lights an LED. A teaching illustration, not a
// circuit simulation.

import type { Task } from "./tasks";
import type { Stage } from "./timeline";

export const COLUMNS = 20;
/** From the top: the + and − rails, two halves of five rows, and the lower rails. */
export const ROWS = ["P", "N", "a", "b", "c", "d", "e", "f", "g", "h", "i", "j", "p", "n"] as const;
export type Row = (typeof ROWS)[number];
/** A row's letter and a column's number: "a5". */
export type Hole = `${Row}${number}`;

export const rowOf = (hole: Hole) => hole[0] as Row;
export const columnOf = (hole: Hole) => Number(hole.slice(1));
const RAILS: Partial<Record<Row, string>> = { P: "upper + rail", N: "upper − rail", p: "lower + rail", n: "lower − rail" };
export const nameOf = (hole: Hole) => (RAILS[rowOf(hole)] ? `${RAILS[rowOf(hole)]}, column ${columnOf(hole)}` : hole);

export const HOLES: Hole[] = ROWS.flatMap((row) => Array.from({ length: COLUMNS }, (_, i): Hole => `${row}${i + 1}`));

/** The metal clip under a hole: a whole rail, or five holes of one column on one side of the gap. */
export function strip(hole: Hole): string {
  const row = rowOf(hole);
  if (RAILS[row]) return row;
  return `${row <= "e" ? "upper" : "lower"} ${columnOf(hole)}`;
}

export type Kind = "jumper" | "resistor" | "led";
export const KINDS: Record<Kind, string> = { jumper: "jumper wire", resistor: "resistor", led: "LED" };

/** A part and the holes its legs are in. An LED's long leg, its anode, is `from`. */
export interface Part {
  kind: Kind;
  from: Hole;
  to: Hole;
}

export interface Board {
  parts: Part[];
  selected?: Hole;
  /** Whether the supply has been switched on to check the circuit as it stands. */
  checked: boolean;
}

export const START: Board = { parts: [], checked: false };
const MOST_JUMPERS = 10;

/** Pushes a part in, or says why it cannot go there. There is one resistor and one LED, so a second one moves the first. */
export function place(board: Board, part: Part): Board | string {
  if (part.from === part.to) return "Each leg needs a hole of its own.";
  const kept = part.kind === "jumper" ? board.parts : board.parts.filter((p) => p.kind !== part.kind);
  const taken = [part.from, part.to].find((h) => kept.some((p) => p.from === h || p.to === h));
  if (taken) return `There is already a leg in ${nameOf(taken)}. Use another hole of the same clip.`;
  if (part.kind === "jumper" && kept.filter((p) => p.kind === "jumper").length >= MOST_JUMPERS) return "No jumper wires are left. Remove one first.";
  return { ...board, parts: [...kept, part], checked: false };
}

export const remove = (board: Board, part: Part): Board => ({ ...board, parts: board.parts.filter((p) => p !== part), checked: false });

/** Names the point each clip belongs to, once the jumpers have joined some of them. */
function points(board: Board): (hole: Hole) => string {
  const parent = new Map<string, string>();
  const find = (s: string): string => (parent.has(s) ? find(parent.get(s)!) : s);
  for (const { kind, from, to } of board.parts) {
    if (kind !== "jumper") continue;
    const [a, b] = [find(strip(from)), find(strip(to))];
    if (a !== b) parent.set(a, b);
  }
  return (hole) => find(strip(hole));
}

/** Every hole joined to this one by metal: its clip, and any clip a jumper leads to. */
export function joined(board: Board, hole: Hole): Set<Hole> {
  const at = points(board);
  return new Set(HOLES.filter((h) => at(h) === at(hole)));
}

/** Which side of the supply a hole is joined to. */
export function side(board: Board, hole: Hole): "+" | "−" | undefined {
  const at = points(board);
  return at(hole) === at("P1") ? "+" : at(hole) === at("N1") ? "−" : undefined;
}

export interface Verdict {
  lit: boolean;
  message: string;
  /** Something is destroyed or overheats. */
  fault?: boolean;
}

const no = (message: string): Verdict => ({ lit: false, message });
const danger = (message: string): Verdict => ({ lit: false, message, fault: true });

/** A part with both legs in one clip, which is a mistake wherever it is. */
export function sharing(board: Board): string | undefined {
  const part = board.parts.find((p) => strip(p.from) === strip(p.to));
  return part && `Both legs of the ${KINDS[part.kind]} are in the same clip, so ${part.kind === "jumper"
    ? "it joins nothing new" : "the metal bridges it and no current goes through it"}. Move one leg to another column.`;
}

/** What happens when the 5 V supply on the upper rails is switched on. */
export function verdict(board: Board): Verdict {
  const at = points(board);
  const [plus, minus] = [at("P1"), at("N1")];
  if (plus === minus)
    return danger("Jumpers join + straight to −. That is a short circuit: the wires get hot, the supply trips or fails, and the board can melt.");

  const led = board.parts.find((p) => p.kind === "led");
  const resistor = board.parts.find((p) => p.kind === "resistor");
  const [anode, cathode] = led ? [at(led.from), at(led.to)] : [];
  if (led && anode === plus && cathode === minus)
    return danger("The LED is straight across 5 V with no resistor. Nothing limits the current: it flashes once and burns out.");

  const shared = sharing(board);
  if (shared) return no(shared);
  if (!led) return no("There is no LED on the board yet.");
  if (anode === cathode) return no("A jumper bridges the LED, so the current goes round it.");
  if (anode === minus && cathode === plus) return no("The LED is reversed, and it has no resistor. Turn it round, and put the resistor in line with it.");
  if (!resistor) return no("The LED has no resistor. It needs one in line, or it will burn out.");
  const ends = [at(resistor.from), at(resistor.to)];
  if (ends[0] === ends[1]) return no("A jumper bridges the resistor, so it limits nothing.");

  /** Where the resistor leads from a point, if it is there. */
  const across = (point?: string) => (point === ends[0] ? ends[1] : point === ends[1] ? ends[0] : undefined);
  const series = (first?: string, last?: string) =>
    (first === plus && across(last) === minus) || (last === minus && across(first) === plus);
  if (series(anode, cathode)) return { lit: true, message: "It lights. Current goes from + through the resistor and the LED to −: about (5 − 2) V ÷ 330 Ω = 9 mA." };
  if (series(cathode, anode)) return no("The LED is reversed, so it blocks the current. Its long leg belongs on the + side.");

  const reaches = (point: string) => [anode, cathode, ...ends].includes(point);
  if (!reaches(plus)) return no("The circuit is open: neither the resistor nor the LED is joined to the + rail.");
  if (!reaches(minus)) return no("The circuit is open: neither the resistor nor the LED is joined to the − rail.");
  return no("The circuit is open: the resistor and the LED do not share a clip. Put a leg of each in the same column, on the same side of the gap.");
}

export const TASKS: Task<Board>[] = [
  {
    text: "Click a hole that is joined to e8.",
    check: ({ selected }) => {
      if (!selected) return "Choose “Look” and click a hole.";
      if (selected === "e8") return "That is e8 itself. Choose another hole that lights with it.";
      if (strip(selected) === strip("e8")) return true;
      return RAILS[rowOf(selected)] ? "That is a rail. It runs along the board and joins no column."
        : columnOf(selected) === 8 ? `${selected} is across the gap. The two halves are not joined.`
          : `${selected} is in column ${columnOf(selected)}. The clips run up and down, not along.`;
    },
  },
  {
    text: "Bring the + rail to the upper half of column 5 with a jumper wire.",
    check: (board) => {
      if (!board.parts.some((p) => p.kind === "jumper")) return "Choose “Jumper”, then click a hole for each end.";
      if (verdict(board).fault) return "The jumpers join + and −. Remove one.";
      return side(board, "a5") === "+" || (side(board, "f5") === "+"
        ? "That is the lower half of column 5, across the gap." : "No jumper joins column 5 to the upper + rail yet.");
    },
  },
  {
    text: "Light the LED: supply +, resistor, LED and supply −, one after the other.",
    check: (board) => {
      if (!board.checked) return "Place the resistor, the LED and any jumpers, then check the circuit.";
      const now = verdict(board);
      return now.lit || now.message;
    },
  },
];

// --- How it works: under the plastic --------------------------------------------

export const BOARD_STAGES: Stage[] = [
  { seconds: 4, text: "The plastic top lifts off. Under the holes there are metal clips." },
  { seconds: 5, text: "Each short clip joins five holes of one column. The long clips under the rails carry + and −." },
  { seconds: 5, text: "A leg pushed into a hole slides between two springs. They grip it and make the contact." },
  { seconds: 7, text: "Now the clips are the wiring: current runs from + through the resistor and the LED, back to −." },
];

/** How far the top has lifted and the leg has gone in, from 0 to 1, and whether current flows. */
export function under(stage: number, progress: number) {
  const smooth = (x: number) => x * x * (3 - 2 * x);
  return {
    lift: stage === 0 ? smooth(progress) : 1,
    leg: stage < 2 ? 0 : stage === 2 ? smooth(Math.min(1, progress * 1.5)) : 1,
    current: stage === 3,
  };
}
