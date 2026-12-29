// A setup's circuit as React Flow nodes and edges.

import type { Edge } from "@xyflow/react";
import { terminalKey } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import type { PartNodeType } from "./PartNode";

export const startNodes = ({ circuit, layout }: Setup): PartNodeType[] =>
  circuit.parts.map((part, i) => {
    const { x, y, rotate = 0 } = layout[part.id] ?? { x: i * 110, y: 0 };
    return { id: part.id, type: "part", position: { x, y }, data: { part, rotate } };
  });

export const startEdges = ({ circuit }: Setup): Edge[] =>
  circuit.wires.map(({ from, to }) => ({
    id: `${terminalKey(from)}--${terminalKey(to)}`,
    source: from.part,
    sourceHandle: from.terminal,
    target: to.part,
    targetHandle: to.terminal,
  }));
