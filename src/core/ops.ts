// The small changes a live board is made of, and applying them to a board.
// Mirrors api/ops.py, which has the last word: here they show at once.

import { canonical, same, type Docs, type Drawing, type PlacedPart, type ProjectBoard } from "./board";
import { TERMINALS, type Analysis, type Terminal, type Wire } from "./circuit";
import { wireKey } from "./compare";

type Value = number | string | boolean | null;
export type Op =
  | { op: "add"; part: PlacedPart }
  /** New values for some of a part's settings; null takes a setting off. */
  | { op: "set"; id: string; values: Record<string, Value> }
  | { op: "move"; id: string; x: number; y: number; rotate: PlacedPart["rotate"] }
  /** Its wires go with it. */
  | { op: "remove"; id: string }
  | { op: "wire" | "unwire"; wire: Wire }
  | { op: "analysis"; analysis: Analysis }
  | { op: "doc"; field: keyof Docs; text: string | null };

/** The next free name of the same kind: R3 -> R4. */
export function freeId(wanted: string, taken: { has: (id: string) => boolean }): string {
  const letters = wanted.replace(/\d+$/, "");
  for (let n = 1; ; n++) {
    const name = `${letters.slice(0, 32 - String(n).length)}${n}`;
    if (!taken.has(name)) return name;
  }
}

const joins = (wire: Wire, id: string) => wire.from.part === id || wire.to.part === id;
const fits = (parts: PlacedPart[], { part, terminal }: Terminal) => {
  const placed = parts.find((p) => p.part.id === part);
  return !!placed && (TERMINALS[placed.part.type] as readonly string[]).includes(terminal);
};

/** One change. On something that is not there it does nothing. */
function applyOne<T extends Drawing>(board: T, op: Op): T {
  const change = (id: string, to: (p: PlacedPart) => PlacedPart) =>
    ({ ...board, parts: board.parts.map((p) => (p.part.id === id ? to(p) : p)) });
  switch (op.op) {
    case "add":
      return board.parts.some((p) => p.part.id === op.part.part.id) ? board : { ...board, parts: [...board.parts, op.part] };
    case "set":
      return change(op.id, (p) => ({
        ...p, part: Object.fromEntries(Object.entries({ ...p.part, ...op.values }).filter(([, v]) => v !== null)) as unknown as PlacedPart["part"],
      }));
    case "move":
      return change(op.id, (p) => ({ ...p, x: op.x, y: op.y, rotate: op.rotate }));
    case "remove":
      return { ...board, parts: board.parts.filter((p) => p.part.id !== op.id), wires: board.wires.filter((w) => !joins(w, op.id)) };
    case "wire":
      return board.wires.some((w) => wireKey(w) === wireKey(op.wire)) || !fits(board.parts, op.wire.from) || !fits(board.parts, op.wire.to)
        ? board : { ...board, wires: [...board.wires, op.wire] };
    case "unwire":
      return { ...board, wires: board.wires.filter((w) => wireKey(w) !== wireKey(op.wire)) };
    case "analysis":
      return { ...board, analysis: op.analysis };
    case "doc":
      return "docs" in board ? { ...board, docs: { ...(board as unknown as ProjectBoard).docs, [op.field]: op.text } } : board;
  }
}
export const applyOps = <T extends Drawing>(board: T, ops: Op[]): T => ops.reduce(applyOne, board);

/** What turns one board into the other. Where parts sit in the list does not count. */
export function diffBoards(before: Drawing, after: Drawing): Op[] {
  const ops: Op[] = [];
  const old = new Map(before.parts.map((p) => [p.part.id, p]));
  const now = new Map(after.parts.map((p) => [p.part.id, p]));
  // Another kind of part under the same name is one gone and another come.
  const gone = new Set([...old].filter(([id, p]) => now.get(id)?.part.type !== p.part.type).map(([id]) => id));
  for (const id of gone) ops.push({ op: "remove", id });
  const [wiresBefore, wiresAfter] = [before, after].map((d) => new Map(d.wires.map((w) => [wireKey(w), w])));
  for (const [key, wire] of wiresBefore)
    if (gone.has(wire.from.part) || gone.has(wire.to.part)) wiresBefore.delete(key);
    else if (!wiresAfter.has(key)) ops.push({ op: "unwire", wire });
  for (const [id, p] of now) {
    const was = old.get(id);
    if (!was || gone.has(id)) {
      ops.push({ op: "add", part: p });
      continue;
    }
    const [a, b] = [was.part as unknown as Record<string, Value>, p.part as unknown as Record<string, Value>];
    const keys = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !same(a[k] ?? null, b[k] ?? null));
    if (keys.length) ops.push({ op: "set", id, values: Object.fromEntries(keys.map((k) => [k, b[k] ?? null])) });
    if (was.x !== p.x || was.y !== p.y || was.rotate !== p.rotate) ops.push({ op: "move", id, x: p.x, y: p.y, rotate: p.rotate });
  }
  for (const [key, wire] of wiresAfter) if (!wiresBefore.has(key)) ops.push({ op: "wire", wire });
  if (!same(before.analysis, after.analysis)) ops.push({ op: "analysis", analysis: after.analysis });
  if ("docs" in before && "docs" in after) {
    const [a, b] = [(before as ProjectBoard).docs, (after as ProjectBoard).docs];
    for (const field of Object.keys(b) as (keyof Docs)[]) if (a[field] !== b[field]) ops.push({ op: "doc", field, text: b[field] });
  }
  return ops;
}

type Rename = (id: string) => string;
export const mapPart = (p: PlacedPart, to: Rename): PlacedPart => ({ ...p, part: { ...p.part, id: to(p.part.id) } });
export const mapWire = (w: Wire, to: Rename): Wire =>
  ({ from: { ...w.from, part: to(w.from.part) }, to: { ...w.to, part: to(w.to.part) } });
export const mapAnalysis = (a: Analysis, to: Rename): Analysis => (a.type === "ac" ? { ...a, source: to(a.source) } : a);

/** The same change with its parts called something else. */
export function mapOp(op: Op, to: Rename): Op {
  switch (op.op) {
    case "add": return { ...op, part: mapPart(op.part, to) };
    case "set":
    case "move":
    case "remove": return { ...op, id: to(op.id) };
    case "wire":
    case "unwire": return { ...op, wire: mapWire(op.wire, to) };
    case "analysis": return { ...op, analysis: mapAnalysis(op.analysis, to) };
    case "doc": return op;
  }
}

/** Renames parts all at once, so that two may even swap names. A part that is in the way of a new name goes. */
export function renameParts(board: Drawing, names: Record<string, string>): Drawing {
  const to: Rename = (id) => names[id] ?? id;
  const taken = new Set(Object.values(names));
  const inTheWay = (id: string) => taken.has(id) && !(id in names);
  return {
    parts: board.parts.filter((p) => !inTheWay(p.part.id)).map((p) => mapPart(p, to)),
    wires: board.wires.filter((w) => !inTheWay(w.from.part) && !inTheWay(w.to.part)).map((w) => mapWire(w, to)),
    analysis: mapAnalysis(board.analysis, to),
  };
}

/** The drawing as separate things that a person changes: each part, each wire and the analysis, as text to compare. */
export const itemsOf = (d: Drawing): Map<string, string> => new Map([
  ...d.parts.map((p) => [`part:${p.part.id}`, canonical(p)] as const),
  ...d.wires.map((w) => [`wire:${wireKey(w)}`, ""] as const),
  ["analysis", canonical(d.analysis)] as const,
]);

/** The names of the things that differ between two drawings. */
export function differing(before: Drawing, after: Drawing): string[] {
  const [a, b] = [itemsOf(before), itemsOf(after)];
  return [...new Set([...a.keys(), ...b.keys()])].filter((key) => a.get(key) !== b.get(key));
}
