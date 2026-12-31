// Compares the circuit a student built with the experiment's own. What counts
// is which terminals are joined, never where a part sits or how a wire runs.
// Everything said here comes from fixed rules.

import type { Link } from "./bench";
import { SOURCES, TERMINALS, type Circuit, type Part, type PartType } from "./circuit";

/** A part on the student's board, with how far it is turned clockwise. */
export interface Placed {
  part: Part;
  rotate: number;
}

export interface Problem {
  /** Of the help page, in errors.json. */
  code: string;
  /** What is wrong. */
  text: string;
  /** Why it matters and how to fix it. The open lab's hints give neither. */
  why?: string;
  fix?: string;
  /** The parts and the wire to point at. */
  parts: string[];
  link?: Link;
}

export interface Report {
  ok: boolean;
  /** The most basic first, at most three. */
  problems: Problem[];
  /** How many more there are. */
  more: number;
  /** The kinds of all the problems, when there are any. */
  codes?: string[];
  /** When correct: identical parts that stand in each other's place, [the student's, the drawing's]. */
  swapped: [string, string][];
}

const MOST = 3;

// ---- Which ways round a part may go ----

const FLIPS: PartType[] = ["resistor", "capacitor", "inductor"];
const isSource = (part: Part) => SOURCES.includes(part.type);

/** Every way to read a part's pins. The first is as they are, and the first `same` make no difference. */
function turnsOf(type: PartType): { same: number; turns: number[][] } {
  const pins = TERMINALS[type].map((_, i) => i);
  if (pins.length < 2) return { same: 1, turns: [pins] };
  if (pins.length === 2) return { same: FLIPS.includes(type) ? 2 : 1, turns: [[0, 1], [1, 0]] };
  if (type === "nand") return { same: 2, turns: [[0, 1, 2], [1, 0, 2], [2, 1, 0], [0, 2, 1]] }; // its inputs are alike
  if (pins.length === 3) return { same: 1, turns: [[0, 1, 2], [2, 1, 0], [1, 0, 2], [0, 2, 1], [1, 2, 0], [2, 0, 1]] };
  // Two pins exchanged; more than that is a new start for the student.
  const swaps = pins.flatMap((a) => pins.slice(a + 1).map((b) => pins.map((p) => (p === a ? b : p === b ? a : p))));
  return { same: 1, turns: [pins, ...swaps] };
}

// ---- Nets ----

/** Numbers the nets: which net each terminal of each part is on. */
function netsOf(parts: Part[], links: Link[]): number[][] {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    while (parent.has(x)) x = parent.get(x)!;
    return x;
  };
  for (const { source, sourceHandle, target, targetHandle } of links) {
    const [a, b] = [find(`${source}.${sourceHandle}`), find(`${target}.${targetHandle}`)];
    if (a !== b) parent.set(a, b);
  }
  const numbers = new Map<string, number>();
  return parts.map((p) => TERMINALS[p.type].map((t) => {
    const root = find(`${p.id}.${t}`);
    if (!numbers.has(root)) numbers.set(root, numbers.size);
    return numbers.get(root)!;
  }));
}

/** Which of the drawing's parts each built part stands for, and which way round. */
interface Match {
  as: number[];
  turn: number[];
}

/** Parts that may stand in for one another: the same but for their name. */
function groupsOf(parts: Part[]): number[] {
  const kinds = parts.map((p) => JSON.stringify(Object.entries(p).filter(([k]) => k !== "id").sort(([a], [b]) => (a < b ? -1 : 1))));
  return kinds.map((k) => kinds.indexOf(k));
}

/**
 * Tells parts apart by what is joined to them, and what to that, and so on, in
 * both circuits at once. Only parts of one colour can stand for each other, so
 * the search below need not try the rest: with many identical parts it would
 * otherwise go through their every order. Undefined if the two cannot match.
 */
function coloursOf(parts: Part[], wanted: number[][], built: number[][], group: number[]): [wanted: number[], built: number[]] | undefined {
  // Pins that may be exchanged, such as a resistor's two, count as the same one.
  const kinds = parts.map((p) => {
    const { same, turns } = turnsOf(p.type);
    return TERMINALS[p.type].map((_, k) => Math.min(...turns.slice(0, same).map((turn) => turn[k])));
  });
  const sides = [wanted, built];
  let nets = sides.map((side) => new Map(side.flat().map((net) => [net, 0])));
  const alike = (a: number[], b: number[]) => a.length === b.length && [...a].sort((x, y) => x - y).join() === [...b].sort((x, y) => x - y).join();
  for (let count = 1; ;) {
    const [names, partNames] = [new Map<string, number>(), new Map<string, number>()];
    const number = (of: Map<string, number>, name: string) => of.get(name) ?? (of.set(name, of.size), of.size - 1);
    const seen = sides.map((side, s) => side.map((pins, i) =>
      number(partNames, `${group[i]}:${pins.map((net, k) => `${kinds[i][k]}/${nets[s].get(net)}`).sort().join()}`)));
    if (!alike(seen[0], seen[1])) return undefined;
    nets = sides.map((side, s) => {
      const at = new Map([...nets[s]].map(([net, colour]): [number, (string | number)[]] => [net, [colour]]));
      side.forEach((pins, i) => pins.forEach((net, k) => at.get(net)!.push(`${seen[s][i]}/${kinds[i][k]}`)));
      return new Map([...at].map(([net, [colour, ...pins]]) => [net, number(names, `${colour}:${pins.sort().join()}`)]));
    });
    if (names.size === count) return [seen[0], seen[1]];
    count = names.size;
  }
}

/** A match in which every net agrees exactly, or undefined if there is none. */
function exact(parts: Part[], wanted: number[][], built: number[][], group: number[]): Match | undefined {
  const n = parts.length;
  if (new Set(wanted.flat()).size !== new Set(built.flat()).size) return undefined;
  const colours = coloursOf(parts, wanted, built, group);
  if (!colours) return undefined;
  const match: Match = { as: Array(n).fill(-1), turn: Array(n).fill(0) };
  const taken = new Set<number>();
  const to = new Map<number, number>(); // built net -> wanted net
  const from = new Map<number, number>();
  let budget = 200_000;

  const next = (): number => {
    let best = -1, most = -1;
    for (let i = 0; i < n; i++) {
      if (match.as[i] >= 0) continue;
      const known = built[i].filter((net) => to.has(net)).length;
      if (known > most) [best, most] = [i, known];
    }
    return best;
  };

  const place = (left: number): boolean => {
    if (!left) return true;
    if (!budget--) return false;
    const i = next();
    const { same, turns } = turnsOf(parts[i].type);
    const slots = [i, ...parts.keys()].filter((j, at, all) => colours[0][j] === colours[1][i] && !taken.has(j) && all.indexOf(j) === at);
    for (const j of slots)
      for (const [t, turn] of turns.slice(0, same).entries()) {
        const added: [number, number][] = [];
        const fits = built[i].every((b, k) => {
          const w = wanted[j][turn[k]];
          if (to.has(b) || from.has(w)) return to.get(b) === w && from.get(w) === b;
          to.set(b, w);
          from.set(w, b);
          added.push([b, w]);
          return true;
        });
        if (fits) {
          match.as[i] = j;
          match.turn[i] = t;
          taken.add(j);
          if (place(left - 1)) return true;
          match.as[i] = -1;
          taken.delete(j);
        }
        for (const [b, w] of added) {
          to.delete(b);
          from.delete(w);
        }
      }
    return false;
  };
  return place(n) ? match : undefined;
}

/**
 * The match that leaves the least to put right: how many connections are
 * missing or extra, and how many parts are the wrong way round.
 */
function closest(parts: Part[], wanted: number[][], built: number[][], group: number[], here: boolean[]): Match {
  const turns = parts.map((p) => turnsOf(p.type));
  // Counts how often each built net meets each wanted one, so that a change to
  // one part costs only its own pins and not a look at the whole board.
  const width = Math.max(...wanted.flat()) + 1;
  const pairs = new Int32Array((Math.max(...built.flat()) + 1) * width);
  const right = new Int32Array(width);
  let cost = 0;
  const count = (i: number, slot: number, t: number, by: 1 | -1) => {
    if (!here[i]) return;
    if (t >= turns[i].same) cost += by;
    const [own, theirs, turn] = [built[i], wanted[slot], turns[i].turns[t]];
    for (let k = 0; k < own.length; k++) {
      const w = theirs[turn[k]], pair = own[k] * width + w;
      if (by === 1) {
        if (!pairs[pair]++) cost += 2;
        if (!right[w]++) cost--;
      } else {
        if (!--pairs[pair]) cost -= 2;
        if (!--right[w]) cost++;
      }
    }
  };
  const nets = new Set(built.filter((_, i) => here[i]).flat()).size;

  const improve = ({ as, turn }: Match): [Match, number] => {
    pairs.fill(0);
    right.fill(0);
    cost = -nets;
    parts.forEach((_, i) => count(i, as[i], turn[i], 1));
    let least = cost;
    // Of all single changes, take the one that helps most, until none does.
    for (;;) {
      let taken: [i: number, a: number, j?: number, b?: number] | undefined;
      for (let i = 0; i < parts.length; i++) {
        if (here[i]) {
          count(i, as[i], turn[i], -1);
          for (let t = 0; t < turns[i].turns.length; t++) {
            count(i, as[i], t, 1);
            if (cost < least) [taken, least] = [[i, t], cost];
            count(i, as[i], t, -1);
          }
          count(i, as[i], turn[i], 1);
        }
        for (let j = i + 1; j < parts.length; j++) {
          if (group[i] !== group[j] || !(here[i] || here[j])) continue;
          const ways = turns[i].same;
          count(i, as[i], turn[i], -1);
          count(j, as[j], turn[j], -1);
          for (let a = 0; a < ways; a++) {
            const own = ways > 1 ? a : turn[i];
            count(i, as[j], own, 1);
            for (let b = 0; b < ways; b++) {
              const other = ways > 1 ? b : turn[j];
              count(j, as[i], other, 1);
              if (cost < least) [taken, least] = [[i, own, j, other], cost];
              count(j, as[i], other, -1);
            }
            count(i, as[j], own, -1);
          }
          count(i, as[i], turn[i], 1);
          count(j, as[j], turn[j], 1);
        }
      }
      if (!taken) return [{ as, turn }, least];
      const [i, a, j, b] = taken;
      [as, turn] = [[...as], [...turn]];
      for (const p of j === undefined ? [i] : [i, j]) count(p, as[p], turn[p], -1);
      if (j !== undefined) {
        [as[i], as[j]] = [as[j], as[i]];
        turn[j] = b!;
      }
      turn[i] = a;
      for (const p of j === undefined ? [i] : [i, j]) count(p, as[p], turn[p], 1);
    }
  };

  let [best, least] = improve({ as: parts.map((_, i) => i), turn: parts.map(() => 0) });
  // That may stop short of the best, so try again from other places, always in the
  // same order so that the same board gets the same answer.
  let seed = 1;
  const random = (below: number) => (seed = (seed * 48271) % 2147483647) % below;

  /** Works outwards from the ground, putting each part where it agrees best with those before it. */
  const grown = (): Match => {
    const m: Match = { as: Array(parts.length).fill(-1), turn: Array(parts.length).fill(0) };
    const [to, from, taken] = [new Map<number, number>(), new Map<number, number>(), new Set<number>()];
    const order = parts.map((_, i) => i).filter((i) => here[i]);
    for (let next = order.find((i) => parts[i].type === "ground") ?? order[0]; next !== undefined;) {
      let [slot, way, most] = [-1, 0, -Infinity];
      for (const j of parts.keys()) {
        if (group[j] !== group[next] || taken.has(j)) continue;
        turns[next].turns.slice(0, turns[next].same).forEach((turn, t) => {
          const agree = built[next].reduce((sum, b, k) => {
            const w = wanted[j][turn[k]];
            return sum + (to.get(b) === w ? 4 : to.has(b) || from.has(w) ? -4 : 0);
          }, random(3));
          if (agree > most) [slot, way, most] = [j, t, agree];
        });
      }
      m.as[next] = slot;
      m.turn[next] = way;
      taken.add(slot);
      built[next].forEach((b, k) => {
        const w = wanted[slot][turns[next].turns[way][k]];
        if (!to.has(b) && !from.has(w)) {
          to.set(b, w);
          from.set(w, b);
        }
      });
      const known = (i: number) => built[i].filter((b) => to.has(b)).length * 3 + random(3);
      next = order.filter((i) => m.as[i] < 0).map((i) => [i, known(i)]).sort((a, b) => b[1] - a[1])[0]?.[0];
    }
    parts.forEach((_, i) => {
      if (m.as[i] >= 0) return;
      m.as[i] = parts.findIndex((_, j) => group[j] === group[i] && !taken.has(j));
      taken.add(m.as[i]);
    });
    return m;
  };

  for (let round = 0; round < 60 && least > 1; round++) {
    let start = grown();
    if (round % 2) {
      start = { as: [...best.as], turn: best.turn.map((t, i) => (t < turns[i].same ? t : 0)) };
      for (let k = 0; k < 2 + (round % 4); k++) {
        const i = random(parts.length);
        const same = parts.flatMap((_, j) => (group[j] === group[i] ? [j] : []));
        const j = same[random(same.length)];
        [start.as[i], start.as[j]] = [start.as[j], start.as[i]];
        if (turns[i].same > 1) start.turn[i] = random(turns[i].same);
      }
    }
    const [other, c] = improve(start);
    if (c < least) [best, least] = [other, c];
  }
  return best;
}

// ---- Words ----

const SIDES = ["left", "top", "right", "bottom"];

const PINS: Partial<Record<PartType, Record<string, string>>> = {
  diode: { a: "anode", k: "cathode" },
  zener: { a: "anode", k: "cathode" },
  bjt: { c: "collector", b: "base", e: "emitter" },
  opamp: { "+": "+ input", "-": "− input", vcc: "positive supply pin", vee: "negative supply pin", out: "output" },
  timer555: { gnd: "ground pin (1)", trig: "trigger pin (2)", out: "output (3)", reset: "reset pin (4)", ctrl: "control pin (5)",
              thr: "threshold pin (6)", dis: "discharge pin (7)", vcc: "supply pin (8)" },
  oneshot: { qn: "inverted output (1)", a1: "input A1 (3)", a2: "input A2 (4)", b: "input B (5)", q: "output (6)", gnd: "ground pin (7)",
             rint: "internal resistor pin (9)", cext: "capacitor pin (10)", rcext: "timing pin (11)", vcc: "supply pin (14)" },
  nand: { a: "first input", b: "second input", out: "output" },
};

/** "left end", "anode", "+ end": what the student sees at a terminal. */
export function pinName({ part, rotate }: Placed, terminal: string): string {
  if (FLIPS.includes(part.type)) return `${SIDES[((terminal === "a" ? 0 : 2) + rotate / 90) % 4]} end`;
  return PINS[part.type]?.[terminal] ?? (terminal === "+" ? "+ end" : "− end");
}

const nameOf = (placed: Placed, terminal: string) =>
  placed.part.type === "ground" ? "the ground" : `${placed.part.id}’s ${pinName(placed, terminal)}`;

const listed = (names: string[], most = 5) => {
  const shown = names.length > most ? [...names.slice(0, most - 1), `${names.length - most + 1} more`] : names;
  return shown.length < 2 ? shown.join("") : `${shown.slice(0, -1).join(", ")} and ${shown.at(-1)}`;
};

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/** What a part does when it is the wrong way round. */
function reversed(placed: Placed, turn: number[]): string {
  const { id, type } = placed.part;
  const moved = TERMINALS[type].filter((_, k) => turn[k] !== k).map((t) => pinName(placed, t));
  const round = `${id} is the wrong way round.`;
  switch (type) {
    case "vsource":
    case "step": return `${round} It would give its voltage with the opposite sign.`;
    case "sine":
    case "square":
    case "triangle": return `${round} Its waveform would be upside down.`;
    case "voltmeter":
    case "ammeter": return `${round} It would read with the opposite sign.`;
    case "diode": return `${round} It would block where it should conduct, and conduct where it should block.`;
    case "zener": return `${round} It holds its zener voltage in one direction only, and about 0.7 V in the other.`;
    case "bjt":
      if (moved.length === 3) return `${id}’s three pins are mixed up. It could not amplify or switch like this.`;
      return `${id}’s ${moved[0]} and ${moved[1]} are exchanged. ` + (moved.includes("base")
        ? "It could not amplify or switch like this."
        : "It would still conduct, but with very little gain.");
    default:
      return `${id}’s ${moved[0]} and ${moved[1]} are exchanged. ` + (
        moved.every((m) => m.includes("input"))
          ? "Its output would move the opposite way, so feedback that should hold it steady would drive it to a supply voltage."
          : moved.every((m) => m.includes("supply"))
            ? "It would not work, and a real one would be destroyed."
            : "It could not work like this.");
  }
}

/** Why each kind of problem matters, and how to fix it. */
const HELP = {
  "part-missing": ["With a part left out it is another circuit, and reads differently.",
    "Click it in the parts list, or drag it to the board."],
  "no-ground": ["Every voltage is measured from the ground, so without one the simulator cannot solve the circuit.",
    "Put the ground from the tray on the board and wire it."],
  "ground-loose": ["A ground with no wire grounds nothing, so there is still no point at 0 V.",
    "Drag a wire from the ground to the point named."],
  "ground-wrong-place": ["Every voltage is counted from the ground, so elsewhere the readings mean something else.",
    "Delete the ground’s wire and join it to the point named."],
  unconnected: ["No current passes through a terminal with nothing on it, so the part cannot do its job.",
    "Drag from each open terminal to where the manual’s drawing joins it."],
  "shorted-source": ["The current would have no limit: on a real bench that blows the fuse or damages the source.",
    "Delete the wire, or move the ammeter, that joins its two ends."],
  "wrong-way-round": ["A part with a direction behaves differently each way round, so the readings would not be the experiment’s.",
    "Move its wires to the right terminals. Turning the part does not help: a wire stays on its terminal."],
  "missing-wire": ["Until the two are joined, current cannot take the path the circuit needs.",
    "Drag from the one terminal to the other."],
  "extra-wire": ["It joins two points that should be apart, so current takes a path the circuit does not have.",
    "Click the dashed wire and press Delete."],
  "sweep-wrong-source": ["The analysis names the source that it sweeps, so the response would be to the wrong one.",
    "Exchange the wires of the two sources."],
} as const;

function problem(kind: keyof typeof HELP, text: string, parts: string[], link?: Link): Problem {
  const [why, fix] = HELP[kind];
  return { code: kind === "ground-loose" ? "unconnected" : kind, text, why, fix, parts, ...(link && { link }) };
}

// ---- The check ----

export function checkCircuit(target: Circuit, board: Placed[], links: Link[]): Report {
  const parts = target.parts;
  const on = new Map(board.map((b) => [b.part.id, b]));
  const here = parts.map((p) => on.has(p.id));
  const wired = new Set(links.flatMap((l) => [`${l.source}.${l.sourceHandle}`, `${l.target}.${l.targetHandle}`]));
  const wanted = netsOf(parts, target.wires.map(({ from, to }) =>
    ({ source: from.part, sourceHandle: from.terminal, target: to.part, targetHandle: to.terminal })));
  const built = netsOf(parts, links);
  const group = groupsOf(parts);

  const solved = here.every(Boolean) ? exact(parts, wanted, built, group) : undefined;
  if (solved) {
    const swapped = solved.as.flatMap((j, i): [string, string][] => (i === j ? [] : [[parts[i].id, parts[j].id]]));
    // A sweep drives one source by name, so its twin will not do.
    const { analysis } = target;
    const taken = analysis.type === "ac" ? swapped.find(([own]) => own === analysis.source) : undefined;
    if (!taken) return { ok: true, problems: [], more: 0, swapped };
    const text = `${taken[0]} is where ${taken[1]} should be. They are alike, but the sweep drives ${taken[0]}, so exchange them.`;
    return { ok: false, more: 0, swapped: [], codes: ["sweep-wrong-source"], problems: [problem("sweep-wrong-source", text, taken)] };
  }

  const match = closest(parts, wanted, built, group, here);
  const all = wanted.flat();
  const open = new Set(all.filter((net) => all.indexOf(net) === all.lastIndexOf(net)));

  // Every terminal on the board, with the net it is on and the one it should be on.
  const pins = parts.flatMap((part, i) => {
    if (!here[i]) return [];
    const { turns } = turnsOf(part.type);
    return TERMINALS[part.type].map((terminal, k) => ({
      part, terminal, key: `${part.id}.${terminal}`, name: nameOf(on.get(part.id)!, terminal),
      // The drawing may leave a pin open, as it does the control pin of a 555.
      loose: !wired.has(`${part.id}.${terminal}`) && !open.has(wanted[match.as[i]][turns[match.turn[i]][k]]),
      is: built[i][k], should: wanted[match.as[i]][turns[match.turn[i]][k]],
    }));
  });
  type Pin = (typeof pins)[number];
  const problems: Problem[] = [];

  // 1. Parts still in the tray.
  const away = parts.filter((p, i) => !here[i] && p.type !== "ground").map((p) => p.id);
  if (away.length)
    problems.push(problem("part-missing", away.length === 1
      ? `${away[0]} is still in the tray. Put it on the board.`
      : `${listed(away)} are still in the tray. Put them on the board.`, []));

  // 2. The ground.
  const zero = wanted[parts.findIndex((p) => p.type === "ground")][0];
  const ground = pins.find((p) => p.part.type === "ground");
  /** The clearest place to name on a net: a source's end if there is one. */
  const landmark = (some: Pin[]) => some.find((p) => isSource(p.part)) ?? some.find((p) => p.part.type !== "ground") ?? some[0];
  const place = landmark(pins.filter((p) => p.should === zero && p.part.type !== "ground"));
  const mates = ground ? pins.filter((p) => p !== ground && p.is === ground.is) : [];
  const astray = mates.length > 0 && mates.every((p) => p.should !== zero);
  const goes = place ? ` Join it to ${place.name}.` : "";
  const shown = [...(ground ? [ground.part.id] : []), ...(place ? [place.part.id] : [])];
  if (!ground)
    problems.push(problem("no-ground", `There is no ground. Every circuit needs one point at 0 V: take the ground from the tray.${goes}`, shown));
  else if (ground.loose) problems.push(problem("ground-loose", `The ground has no wire.${goes}`, shown));
  else if (astray)
    problems.push(problem("ground-wrong-place",
      `The ground is in the wrong place, at ${landmark(mates).name}.${goes.replace("Join it to", "It belongs at")}`,
      [...shown, landmark(mates).part.id]));

  // 3. Terminals with no wire.
  for (const { part } of board) {
    const own = pins.filter((p) => p.part.id === part.id);
    const loose = own.filter((p) => p.loose);
    if (!loose.length || part.type === "ground") continue;
    const names = listed(loose.map((p) => pinName(on.get(part.id)!, p.terminal)));
    problems.push(problem("unconnected", loose.length === own.length ? `${part.id} has no wires.`
      : `${part.id}’s ${names} ${loose.length > 1 ? "have" : "has"} no wire.`, [part.id]));
  }

  // 4. Shorted sources, through wires or an ammeter, which is as good as one.
  const meters = parts.filter((p, i) => here[i] && p.type === "ammeter");
  const paths = netsOf(parts, [...links, ...meters.map((m) => ({ source: m.id, sourceHandle: "+", target: m.id, targetHandle: "-" }))]);
  const shorted = new Set<number>();
  parts.forEach((part, i) => {
    if (!here[i] || !isSource(part) || paths[i][0] !== paths[i][1]) return;
    for (const pin of pins) if (paths[parts.indexOf(pin.part)].includes(paths[i][0])) shorted.add(pin.is);
    problems.push(problem("shorted-source",
      `${part.id} is shorted: its two ends are joined ${built[i][0] === built[i][1] ? "by wires" : "through nothing but an ammeter"}. ` +
      "The current would have no limit.", [part.id]));
  });

  // 5. Parts the wrong way round.
  parts.forEach((part, i) => {
    const { same, turns } = turnsOf(part.type);
    if (here[i] && match.turn[i] >= same)
      problems.push(problem("wrong-way-round", reversed(on.get(part.id)!, turns[match.turn[i]]), [part.id]));
  });

  // 6. Missing connections, between places that do have wires.
  const rest = pins.filter((p) => !p.loose && !(astray && p === ground));
  for (const net of new Set(wanted.flat())) {
    const pieces = new Map<number, Pin[]>();
    for (const p of rest) if (p.should === net) pieces.set(p.is, [...(pieces.get(p.is) ?? []), p]);
    const [main, ...others] = [...pieces.values()].sort((a, b) => b.length - a.length);
    for (const other of others) {
      const [a, b] = [landmark(other), landmark(main)];
      problems.push(problem("missing-wire", capital(`join ${a.name} to ${b.name}.`), [a.part.id, b.part.id]));
    }
  }

  // 7. Extra connections: the wires that join two different nets.
  const at = new Map(pins.map((p) => [p.key, p]));
  for (const net of new Set(rest.map((p) => p.is))) {
    if (shorted.has(net)) continue;
    const met = new Map<number, number>();
    const find = (x: number): number => (met.has(x) ? find(met.get(x)!) : x);
    for (const link of links) {
      const [a, b] = [at.get(`${link.source}.${link.sourceHandle}`)!, at.get(`${link.target}.${link.targetHandle}`)!];
      if (a.is !== net || find(a.should) === find(b.should) || (astray && (a === ground || b === ground))) continue;
      met.set(find(a.should), find(b.should));
      problems.push(problem("extra-wire", `${capital(a.name)} and ${b.name} should not be joined here.`, [a.part.id, b.part.id], link));
    }
  }

  return {
    ok: false, problems: problems.slice(0, MOST), more: Math.max(0, problems.length - MOST), swapped: [],
    codes: [...new Set(problems.map((p) => p.code))],
  };
}
