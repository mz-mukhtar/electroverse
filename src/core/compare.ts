// What differs between two saved boards. The readings come from running both
// through /api/simulate when they are compared; none are kept.

import { reading } from "./bench";
import { circuitOf, same, type Drawing, type PlacedPart } from "./board";
import { pinName } from "./check";
import type { Analysis, Circuit, Part, SimulationResult, Terminal, Wire } from "./circuit";
import { PARTS } from "./parts";
import { ApiError } from "./simulate";
import { format } from "./units";

export interface Changes {
  added: Part[];
  removed: Part[];
  changed: { id: string; what: string; before: string; after: string }[];
  wiresAdded: string[];
  wiresRemoved: string[];
}

const fieldName = (part: Part, key: string) => PARTS[part.type].fields.find((f) => f.key === key)?.label ?? key;

function shown(part: Part, key: string, value: unknown): string {
  if (value === undefined) return "not set";
  if (typeof value === "boolean") return value ? "yes" : "no";
  if (typeof value !== "number") return String(value);
  const unit = PARTS[part.type].fields.find((f) => f.key === key)?.unit ?? "";
  return unit === "%" ? `${value} %` : format(value, unit);
}

export function analysisText(a: Analysis): string {
  if (a.type === "op") return "DC";
  if (a.type === "tran") return `transient, ${format(a.stop, "s")} in steps of ${format(a.step, "s")}` +
    (a.start ? `, recorded from ${format(a.start, "s")}` : "");
  return `AC sweep of ${a.source || "no source"}, ${format(a.start, "Hz")} to ${format(a.stop, "Hz")}, ${a.points} points, ${a.scale ?? "log"}`;
}

/** A wire is the two terminals it joins, whichever way round it was drawn. */
export const wireKey = ({ from, to }: Wire) => [`${from.part}.${from.terminal}`, `${to.part}.${to.terminal}`].sort().join(" ");

export function wireText(wire: Wire, parts: PlacedPart[]): string {
  const end = ({ part, terminal }: Terminal) => {
    const placed = parts.find((p) => p.part.id === part)!;
    return placed.part.type === "ground" ? part : `${part}’s ${pinName(placed, terminal)}`;
  };
  return `${end(wire.from)} to ${end(wire.to)}`;
}

export function compareBoards(before: Drawing, after: Drawing): Changes {
  // The same name on another kind of part is one part gone and another come.
  const key = (p: PlacedPart) => `${p.part.id} ${p.part.type}`;
  const [old, now] = [new Map(before.parts.map((p) => [key(p), p.part])), new Map(after.parts.map((p) => [key(p), p.part]))];
  const changed: Changes["changed"] = [];
  for (const [k, part] of now) {
    const was = old.get(k) as Record<string, unknown> | undefined;
    if (!was) continue;
    const is = part as unknown as Record<string, unknown>;
    for (const field of new Set([...Object.keys(was), ...Object.keys(is)]))
      if (!same(was[field] ?? null, is[field] ?? null))
        changed.push({ id: part.id, what: fieldName(part, field), before: shown(part, field, was[field]), after: shown(part, field, is[field]) });
  }
  if (!same(before.analysis, after.analysis))
    changed.push({ id: "", what: "analysis", before: analysisText(before.analysis), after: analysisText(after.analysis) });
  const wires = (d: Drawing, other: Drawing) => {
    const there = new Set(other.wires.map(wireKey));
    return d.wires.filter((w) => !there.has(wireKey(w))).map((w) => wireText(w, d.parts));
  };
  return {
    added: [...now].filter(([k]) => !old.has(k)).map(([, p]) => p),
    removed: [...old].filter(([k]) => !now.has(k)).map(([, p]) => p),
    changed,
    wiresAdded: wires(after, before),
    wiresRemoved: wires(before, after),
  };
}

export interface Readings {
  /** Why a side could not be simulated. */
  failures: { side: "before" | "after"; message: string; code?: string }[];
  /** The parts whose readings differ. */
  rows: { id: string; before?: string; after?: string }[];
  /** How many read the same. */
  unchanged: number;
}

export async function compareReadings(before: Drawing, after: Drawing, simulate: (c: Circuit) => Promise<SimulationResult>): Promise<Readings> {
  const failures: Readings["failures"] = [];
  const read = async (side: "before" | "after", drawing: Drawing) => {
    let result: SimulationResult;
    try {
      result = await simulate(circuitOf(drawing));
    } catch (e) {
      failures.push({ side, message: e instanceof ApiError ? e.message : "The server could not be reached.", code: e instanceof ApiError ? e.code : undefined });
      return undefined;
    }
    return new Map(drawing.parts.flatMap(({ part }) => {
      const value = reading(part, result);
      return value ? [[part.id, value] as const] : [];
    }));
  };
  // One after the other: the server runs only a few at a time.
  const old = await read("before", before);
  const now = await read("after", after);
  const ids = [...new Set([...(old?.keys() ?? []), ...(now?.keys() ?? [])])];
  const differ = ids.filter((id) => old?.get(id) !== now?.get(id));
  const rows = old && now ? differ.map((id) => ({ id, before: old.get(id), after: now.get(id) })) : [];
  return { failures, rows, unchanged: old && now ? ids.length - rows.length : 0 };
}
