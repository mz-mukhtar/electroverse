// A board as one drawing that scales, for paper. The board on screen is laid
// out by React Flow for a window of a certain size, and would be cut off.

import { getSmoothStepPath } from "@xyflow/react";
import { PNP } from "../../core/circuit";
import { leads } from "../bench/flow";
import type { Link } from "../../core/bench";
import { description, SIDES, sizeOf, Symbol, terminalsOf, type PartNodeType } from "../bench/PartNode";

const CHAR = 6.2; // about the width of a letter of a label

export function CircuitFigure({ nodes, edges }: { nodes: PartNodeType[]; edges: Link[] }) {
  const pins = new Map(nodes.flatMap(({ id, position, data: { part, rotate } }) =>
    terminalsOf(part.type, rotate).map((t) => [`${id}.${t.pin}`, { x: position.x + t.x, y: position.y + t.y, side: SIDES[t.side] }] as const)));
  const red = leads(nodes.map((n) => n.data.part), edges);
  const wires = edges.flatMap((e) => {
    const [a, b] = [pins.get(`${e.source}.${e.sourceHandle}`), pins.get(`${e.target}.${e.targetHandle}`)];
    if (!a || !b) return [];
    const [path] = getSmoothStepPath({ sourceX: a.x, sourceY: a.y, sourcePosition: a.side, targetX: b.x, targetY: b.y, targetPosition: b.side });
    return [{ path, ends: [a, b], lead: red.has(e) }];
  });
  const labels = nodes.flatMap(({ position: { x, y }, data: { part, rotate } }) => {
    if (part.type === "ground") return [];
    const size = sizeOf(part.type);
    const text = `${part.id} ${description(part)}`.trim();
    if (part.type === "timer555" || part.type === "oneshot") return [{ id: part.id, text, x: x + size / 2, y: y + size * 0.57 + 11, beside: false }];
    // As on the board: beside a part whose terminals are at the top or bottom, and under the others.
    const beside = part.type === "bjt" || part.type === "opamp" || rotate % 180 !== 0;
    return [{ id: part.id, text, x: beside ? x + size / 2 + 24 : x + size / 2, y: beside ? y + 27 : y + size + 11, beside }];
  });

  // Everything there is, wires and labels too, decides how large the drawing is.
  const xs: number[] = [], ys: number[] = [];
  const reach = (x: number, y: number) => { xs.push(x); ys.push(y); };
  for (const { position: { x, y }, data } of nodes) {
    reach(x, y);
    reach(x + sizeOf(data.part.type), y + sizeOf(data.part.type));
  }
  for (const { path } of wires) {
    const numbers = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    for (let i = 0; i + 1 < numbers.length; i += 2) reach(numbers[i], numbers[i + 1]);
  }
  for (const { text, x, y, beside } of labels) {
    const width = text.length * CHAR;
    reach(beside ? x : x - width / 2, y - 11);
    reach(beside ? x + width : x + width / 2, y + 4);
  }
  if (!xs.length) return <p>The board is empty.</p>;
  const [left, top] = [Math.min(...xs) - 10, Math.min(...ys) - 10];
  const [width, height] = [Math.max(...xs) + 10 - left, Math.max(...ys) + 10 - top];

  return (
    <svg className="circuit-figure" viewBox={`${left} ${top} ${width} ${height}`} style={{ width: `${Math.round(width * 1.2)}px` }} role="img" aria-label="The circuit">
      {wires.map(({ path, lead }, i) => <path key={i} className={lead ? "wire lead" : "wire"} d={path} />)}
      {nodes.map(({ id, position: { x, y }, data: { part, rotate } }) => {
        const size = sizeOf(part.type);
        return (
          <g key={id} className={size > 60 ? "symbol chip" : "symbol"} transform={`translate(${x} ${y}) rotate(${rotate} ${size / 2} ${size / 2})`}>
            <Symbol type={part.type} pnp={"model" in part && PNP.includes(part.model)} turn={rotate} />
            {(part.type === "ammeter" || part.type === "voltmeter") && (
              <text x="30" y="36" transform={`rotate(${-rotate} 30 30)`}>{part.type === "ammeter" ? "A" : "V"}</text>
            )}
          </g>
        );
      })}
      {wires.flatMap(({ ends }, i) => ends.map(({ x, y }, k) => <circle key={`${i}.${k}`} className="end" cx={x} cy={y} r="3" />))}
      {labels.map(({ id, text, x, y, beside }) => <text key={id} className="name" x={x} y={y} textAnchor={beside ? "start" : "middle"}>{text}</text>)}
    </svg>
  );
}
