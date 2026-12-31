// The errors in a class's submissions, found by the checks students have
// themselves: the open lab's general ones, and the guided labs' where the
// assignment has a reference circuit.

import type { Link } from "./bench";
import { circuitOf, type Drawing } from "./board";
import { checkCircuit, type Placed } from "./check";
import { TERMINALS, type Part } from "./circuit";
import { codesOf, findFaults } from "./faults";
import { linksOf } from "./rebuild";

/** Everything about a part but its name. A box that was ticked and cleared again is as good as never ticked. */
const kindOf = (part: Part) =>
  JSON.stringify(Object.entries(part).filter(([key, value]) => key !== "id" && value !== false && value !== undefined).sort(([a], [b]) => (a < b ? -1 : 1)));

/**
 * A student's own circuit under the reference's part names, which is how
 * checkCircuit knows parts. A part of the same kind and values stands for the
 * reference's, one of the same name first. Parts the reference does not have
 * are left out, but what is joined through their terminals stays joined.
 */
export function inTermsOf(reference: Drawing, circuit: Drawing): { board: Placed[]; links: Link[] } {
  const free = circuit.parts.filter((p) => p.part.type !== "ground");
  const wanted = reference.parts.filter((p) => p.part.type !== "ground");
  const board: Placed[] = [];
  const names = new Map<string, string>();
  const match = (fits: (own: Part, theirs: Part) => boolean) => {
    for (const { part } of wanted) {
      if (board.some((b) => b.part.id === part.id)) continue;
      const at = free.findIndex((p) => kindOf(p.part) === kindOf(part) && fits(p.part, part));
      if (at < 0) continue;
      const [own] = free.splice(at, 1);
      names.set(own.part.id, part.id);
      board.push({ part, rotate: own.rotate });
    }
  };
  const [a, b] = [circuit.analysis, reference.analysis];
  if (a.type === "ac" && b.type === "ac") match((own, theirs) => own.id === a.source && theirs.id === b.source);
  match((own, theirs) => own.id === theirs.id);
  match(() => true);

  // However many grounds a student has used, they are one point.
  const grounds = circuit.parts.filter((p) => p.part.type === "ground");
  const zero = reference.parts.find((p) => p.part.type === "ground");
  if (grounds.length && zero) {
    board.push({ part: zero.part, rotate: grounds[0].rotate });
    names.set(grounds[0].part.id, zero.part.id);
  }
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    while (parent.has(x)) x = parent.get(x)!;
    return x;
  };
  const join = (x: string, y: string) => {
    if (find(x) !== find(y)) parent.set(find(x), find(y));
  };
  for (const { from, to } of circuit.wires) join(`${from.part}.${from.terminal}`, `${to.part}.${to.terminal}`);
  for (const ground of grounds.slice(1)) join(`${ground.part.id}.gnd`, `${grounds[0].part.id}.gnd`);
  const first = new Map<string, [part: string, terminal: string]>();
  const links: Link[] = [];
  for (const { part } of circuit.parts) {
    const name = names.get(part.id);
    if (!name) continue;
    for (const terminal of TERMINALS[part.type]) {
      const net = find(`${part.id}.${terminal}`);
      const start = first.get(net);
      if (start) links.push({ source: start[0], sourceHandle: start[1], target: name, targetHandle: terminal });
      else first.set(net, [name, terminal]);
    }
  }
  return { board, links };
}

/** The codes of what is wrong with one circuit, each once. */
export function errorsIn(circuit: Drawing, reference?: Drawing | null): string[] {
  if (!circuit.parts.length) return ["nothing-to-simulate"];
  const codes = codesOf(findFaults(circuit.parts.map((p) => p.part), linksOf(circuit.wires), circuit.analysis));
  if (reference) {
    const { board, links } = inTermsOf(reference, circuit);
    codes.push(...(checkCircuit(circuitOf(reference), board, links).codes ?? []));
  }
  return [...new Set(codes)];
}

export interface CommonErrors {
  /** How many circuits have each error, the most common first. */
  counts: [code: string, circuits: number][];
  /** How many have none. */
  clean: number;
}

/** Looks through them all, letting the page breathe in between. */
export async function commonErrors(circuits: Drawing[], reference: Drawing | null, seen: (done: number) => void = () => {}): Promise<CommonErrors> {
  const counts = new Map<string, number>();
  let clean = 0;
  let paused = performance.now();
  for (const [i, circuit] of circuits.entries()) {
    const codes = errorsIn(circuit, reference);
    if (!codes.length) clean++;
    for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
    if (performance.now() - paused > 50) {
      seen(i + 1);
      await new Promise((done) => setTimeout(done, 0));
      paused = performance.now();
    }
  }
  return { counts: [...counts].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)), clean };
}
