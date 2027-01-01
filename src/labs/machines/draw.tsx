// The few symbols the circuit diagrams are drawn with.

import type { ReactNode } from "react";

export const Figure = ({ width, height, label, children, caption }: {
  width: number; height: number; label: string; children: ReactNode; caption?: string;
}) => (
  <figure className="m-schematic">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={label} style={{ maxWidth: `${width * 1.15}px` }}>
      {children}
    </svg>
    {caption && <figcaption>{caption}</figcaption>}
  </figure>
);

/** A run of wire through points written as "x,y x,y". */
export const Wire = ({ at, dashed }: { at: string; dashed?: boolean }) => <polyline className={dashed ? "m-wire m-dashed" : "m-wire"} points={at} />;

export const Dot = ({ x, y }: { x: number; y: number }) => <circle className="m-joint" cx={x} cy={y} r="3" />;

export const Terminal = ({ x, y, name, place = "above" }: { x: number; y: number; name?: string; place?: "above" | "below" | "left" | "right" }) => (
  <g>
    <circle className="m-terminal" cx={x} cy={y} r="3.5" />
    {name && (
      <text x={place === "left" ? x - 8 : place === "right" ? x + 8 : x} y={place === "above" ? y - 8 : place === "below" ? y + 16 : y + 4}
            textAnchor={place === "left" ? "end" : place === "right" ? "start" : "middle"}>{name}</text>
    )}
  </g>
);

export const Text = ({ x, y, children, anchor = "middle" }: { x: number; y: number; children: ReactNode; anchor?: "start" | "middle" | "end" }) => (
  <text x={x} y={y} textAnchor={anchor}>{children}</text>
);

/** A meter where it sits: A, V, W, f. It covers the wire under it. */
export const Meter = ({ x, y, is }: { x: number; y: number; is: string }) => (
  <g className="m-meter">
    <circle cx={x} cy={y} r="14" />
    <text x={x} y={y + 4.5} textAnchor="middle">{is}</text>
  </g>
);

export const Box = ({ x, y, w, h, label }: { x: number; y: number; w: number; h: number; label: string | string[] }) => {
  const lines = Array.isArray(label) ? label : [label];
  return (
    <g className="m-box">
      <rect x={x} y={y} width={w} height={h} rx="4" />
      {lines.map((line, i) => (
        <text key={i} x={x + w / 2} y={y + h / 2 + 4 + (i - (lines.length - 1) / 2) * 14} textAnchor="middle">{line}</text>
      ))}
    </g>
  );
};

/** A winding running downwards (or to the right) from (x, y), `turns` humps. */
export function Coil({ x, y, length, across, flip }: { x: number; y: number; length: number; across?: boolean; flip?: boolean }) {
  const turns = 4, r = length / turns / 2;
  const sweep = flip ? 0 : 1;
  const d = across
    ? `M${x} ${y}` + `a${r} ${r} 0 0 ${sweep} ${2 * r} 0`.repeat(turns)
    : `M${x} ${y}` + `a${r} ${r} 0 0 ${sweep} 0 ${2 * r}`.repeat(turns);
  return <path className="m-wire" d={d} />;
}

/** A resistor between two points on one line. */
export function Resistor({ x, y, length, across, label }: { x: number; y: number; length: number; across?: boolean; label?: string }) {
  const body = length * 0.6, lead = (length - body) / 2;
  return across ? (
    <g>
      <Wire at={`${x},${y} ${x + lead},${y}`} />
      <rect className="m-part" x={x + lead} y={y - 7} width={body} height="14" />
      <Wire at={`${x + lead + body},${y} ${x + length},${y}`} />
      {label && <Text x={x + length / 2} y={y - 12}>{label}</Text>}
    </g>
  ) : (
    <g>
      <Wire at={`${x},${y} ${x},${y + lead}`} />
      <rect className="m-part" x={x - 7} y={y + lead} width="14" height={body} />
      <Wire at={`${x},${y + lead + body} ${x},${y + length}`} />
      {label && <Text x={x + 12} y={y + length / 2 + 4} anchor="start">{label}</Text>}
    </g>
  );
}

/** A switch in a horizontal run, from x to x + 30. */
export const Switch = ({ x, y, closed, name }: { x: number; y: number; closed: boolean; name?: string }) => (
  <g>
    <Wire at={closed ? `${x},${y} ${x + 30},${y}` : `${x},${y} ${x + 26},${y - 13}`} />
    <circle className="m-terminal" cx={x} cy={y} r="3" />
    <circle className="m-terminal" cx={x + 30} cy={y} r="3" />
    {name && <Text x={x + 15} y={y + 18}>{name}</Text>}
  </g>
);

/** The round body of a machine: M or G, with its shaft. */
export const Machine = ({ x, y, r = 34, is }: { x: number; y: number; r?: number; is: string }) => (
  <g className="m-machine">
    <circle cx={x} cy={y} r={r} />
    <text x={x} y={y + 6} textAnchor="middle">{is}</text>
  </g>
);
