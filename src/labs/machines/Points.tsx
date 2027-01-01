// A small graph of the student's own readings, which also prints.

import type { GraphSpec, Options, Plotted, Row } from "./bench";

const W = 460, H = 250, LEFT = 56, RIGHT = 14, TOP = 10, BOTTOM = 36;

const tidy = (v: number) => String(Number(v.toPrecision(3)));

function ticks(low: number, high: number): number[] {
  const raw = (high - low) / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * [1, 2, 5, 10].find((m) => m * power >= raw)!;
  const list = [];
  for (let v = Math.ceil(low / step) * step; v <= high + step * 1e-6; v += step) list.push(Number(v.toPrecision(12)));
  return list;
}

/** A range with room round it, and zero kept in view for a quantity that starts there. */
function range(values: number[]): [number, number] {
  let low = Math.min(...values), high = Math.max(...values);
  if (low > 0 && low < 0.4 * high) low = 0;
  if (high - low <= 1e-9 * Math.max(Math.abs(high), 1)) [low, high] = [low - (Math.abs(low) / 10 || 1), high + (Math.abs(high) / 10 || 1)];
  const room = (high - low) * 0.05;
  return [low === 0 ? 0 : low - room, high + room];
}

const valueOf = (p: Plotted, row: Row, options: Options) => (p.of ? p.of(row.data, options) : Number(row.data[p.key]));

export interface Line {
  name: string;
  points: [number, number][];
}

/** The rows as lines to draw: one for each quantity against the x one, in order of x. */
export function linesOf(graph: GraphSpec, rows: Row[], options: Options): Line[] {
  return graph.y.map((y) => ({
    name: y.label,
    points: rows
      .map((row): [number, number] => [valueOf(graph.x, row, options), valueOf(y, row, options)])
      .filter((p) => p.every(Number.isFinite))
      .sort((a, b) => a[0] - b[0]),
  }));
}

export function Plot({ title, xLabel, yLabel, lines, curve, marks }: {
  title: string; xLabel: string; yLabel: string; lines: Line[];
  /** A theory curve under the readings. */
  curve?: [number, number][];
  marks?: boolean;
}) {
  const all = [...lines.flatMap((l) => l.points), ...(curve ?? [])];
  if (!all.length) return null;
  const [x0, x1] = range(all.map((p) => p[0]));
  const [y0, y1] = range(all.map((p) => p[1]));
  const sx = (v: number) => LEFT + ((v - x0) / (x1 - x0)) * (W - LEFT - RIGHT);
  const sy = (v: number) => TOP + ((y1 - v) / (y1 - y0)) * (H - TOP - BOTTOM);
  const path = (points: [number, number][]) => points.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join(" ");
  return (
    <figure className="m-points">
      <figcaption>
        {title}
        {lines.length > 1 && lines.map((l, i) => <span key={l.name} className="m-key"><i className={`m-s${i}`} />{l.name}</span>)}
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
        {ticks(y0, y1).map((v) => (
          <g key={v}>
            <line className={v === 0 ? "m-axis" : "m-grid"} x1={LEFT} x2={W - RIGHT} y1={sy(v)} y2={sy(v)} />
            <text x={LEFT - 6} y={sy(v) + 4} textAnchor="end">{tidy(v)}</text>
          </g>
        ))}
        {ticks(x0, x1).map((v) => (
          <g key={v}>
            <line className={v === 0 ? "m-axis" : "m-grid"} x1={sx(v)} x2={sx(v)} y1={TOP} y2={H - BOTTOM} />
            <text x={sx(v)} y={H - BOTTOM + 14} textAnchor="middle">{tidy(v)}</text>
          </g>
        ))}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 5} textAnchor="middle">{xLabel}</text>
        <text x={12} y={(TOP + H - BOTTOM) / 2} textAnchor="middle" transform={`rotate(-90 12 ${(TOP + H - BOTTOM) / 2})`}>{yLabel}</text>
        {curve && <polyline className="m-curve" points={path(curve)} />}
        {lines.map((l, i) => (
          <g key={l.name} className={`m-s${i}`}>
            {!curve && !marks && l.points.length > 1 && <polyline points={path(l.points)} />}
            {l.points.map(([x, y], k) => <circle key={k} cx={sx(x)} cy={sy(y)} r="3.5" />)}
          </g>
        ))}
      </svg>
    </figure>
  );
}

export const Graph = ({ graph, rows, options }: { graph: GraphSpec; rows: Row[]; options: Options }) => (
  <Plot title={graph.title} xLabel={graph.x.label} yLabel={graph.y.length === 1 ? graph.y[0].label : ""} lines={linesOf(graph, rows, options)} marks={graph.marks} />
);
