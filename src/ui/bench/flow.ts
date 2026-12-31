// A setup's circuit as React Flow nodes and edges.

import type { Edge } from "@xyflow/react";
import { toCircuit, type Link } from "../../core/bench";
import type { Drawing } from "../../core/board";
import { wireKey } from "../../core/compare";
import { applyOps, mapAnalysis } from "../../core/ops";
import type { Patch } from "../../core/live";
import { terminalKey, type Analysis, type Part, type Wire } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import type { PartNodeType } from "./PartNode";

export const startNodes = ({ circuit, layout }: Setup): PartNodeType[] =>
  circuit.parts.map((part, i) => {
    const { x, y, rotate = 0 } = layout[part.id] ?? { x: i * 110, y: 0 };
    return { id: part.id, type: "part", position: { x, y }, data: { part, rotate } };
  });

export const startEdges = ({ circuit }: { circuit: { wires: Wire[] } }): Edge[] =>
  circuit.wires.map(({ from, to }) => ({
    id: `${terminalKey(from)}--${terminalKey(to)}`,
    source: from.part,
    sourceHandle: from.terminal,
    target: to.part,
    targetHandle: to.terminal,
  }));

/** What of a board is saved: not React Flow's own objects, nor what is selected. */
export const drawingOf = ({ nodes, edges, analysis }: { nodes: PartNodeType[]; edges: Link[]; analysis: Analysis }): Drawing => ({
  parts: nodes.map(({ position: { x, y }, data: { part, rotate } }) => ({ part, x, y, rotate })),
  wires: toCircuit([], edges).wires,
  analysis,
});

/** And back to a board. */
export const boardOf = ({ parts, wires, analysis }: Drawing) => ({
  nodes: parts.map(({ part, x, y, rotate }): PartNodeType => ({ id: part.id, type: "part", position: { x, y }, data: { part, rotate } })),
  edges: startEdges({ circuit: { wires } }),
  analysis,
});

const keyOfEdge = (edge: Edge) => wireKey(toCircuit([], [edge]).wires[0]);

/**
 * Puts a change made elsewhere on the board. What is selected here stays so,
 * and a part goes on being the same one under a new name.
 */
export function patchBoard({ renamed, ops }: Patch) {
  const to = (id: string) => renamed[id] ?? id;
  const taken = new Set(Object.values(renamed));
  const inTheWay = (id: string) => taken.has(id) && !(id in renamed);
  return {
    nodes(all: PartNodeType[]): PartNodeType[] {
      const kept = all.filter((n) => !inTheWay(n.id))
        .map((n) => (to(n.id) === n.id ? n : { ...n, id: to(n.id), data: { ...n.data, part: { ...n.data.part, id: to(n.id) } } }));
      const known = new Map(kept.map((n) => [n.id, n]));
      const before = drawingOf({ nodes: kept, edges: [], analysis: { type: "op" } });
      const after = applyOps(before, ops.filter((op) => op.op !== "wire" && op.op !== "unwire" && op.op !== "analysis"));
      if (after === before) return kept;
      const same = new Map(before.parts.map((p) => [p.part.id, p]));
      return after.parts.map((p) => {
        const node = known.get(p.part.id);
        return node && same.get(p.part.id) === p ? node : { ...node, ...boardOf({ parts: [p], wires: [], analysis: before.analysis }).nodes[0] };
      });
    },
    edges(all: Edge[]): Edge[] {
      let edges = all.filter((e) => !inTheWay(e.source) && !inTheWay(e.target)).map((e) =>
        to(e.source) === e.source && to(e.target) === e.target ? e
          : { ...startEdges({ circuit: { wires: toCircuit([], [{ ...e, source: to(e.source), target: to(e.target) }]).wires } })[0], selected: e.selected });
      for (const op of ops) {
        if (op.op === "remove") edges = edges.filter((e) => e.source !== op.id && e.target !== op.id);
        if (op.op !== "wire" && op.op !== "unwire") continue;
        const key = wireKey(op.wire);
        const there = edges.some((e) => keyOfEdge(e) === key);
        if (op.op === "unwire" && there) edges = edges.filter((e) => keyOfEdge(e) !== key);
        if (op.op === "wire" && !there) edges = [...edges, ...startEdges({ circuit: { wires: [op.wire] } })];
      }
      return edges;
    },
    analysis: (now: Analysis): Analysis =>
      ops.reduce((a, op) => (op.op === "analysis" ? op.analysis : a), mapAnalysis(now, to)),
  };
}

/**
 * The wires that are positive leads: everything on the node of a DC or step
 * source's positive end. Only there does the app know the polarity, so an AC
 * source colours nothing, and neither does a node that is grounded.
 */
export function leads<L extends Link>(parts: Part[], links: L[]): Set<L> {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    while (parent.has(x)) x = parent.get(x)!;
    return x;
  };
  const ends = (l: Link) => [`${l.source}.${l.sourceHandle}`, `${l.target}.${l.targetHandle}`];
  for (const link of links) {
    const [a, b] = ends(link).map(find);
    if (a !== b) parent.set(a, b);
  }
  const grounded = new Set(parts.filter((p) => p.type === "ground").map((p) => find(`${p.id}.gnd`)));
  const positive = new Set(parts.flatMap((p) =>
    (p.type === "vsource" || p.type === "step") && p.value !== 0 ? [find(`${p.id}.${p.value > 0 ? "+" : "-"}`)] : []));
  return new Set(links.filter((l) => {
    const node = find(ends(l)[0]);
    return positive.has(node) && !grounded.has(node);
  }));
}
