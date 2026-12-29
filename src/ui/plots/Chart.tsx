import { useState, type PointerEvent } from "react";
import { format } from "../../core/units";
import "./plots.css";

export interface Series {
  name: string;
  x: number[];
  y: number[];
}

interface Props {
  title: string;
  series: Series[];
  xUnit: string;
  yUnit: string;
  xLabel: string;
  logX?: boolean;
  /** X-Y mode: the points are a path, so the nearest point is picked, not the nearest x. */
  path?: boolean;
  /** More text for the readout at the chosen point. */
  more?: (index: number) => string;
}

const WIDTH = 640, HEIGHT = 260, LEFT = 64, RIGHT = 26, TOP = 8, BOTTOM = 36;

function extent(values: number[][]): [number, number] {
  let min = Infinity, max = -Infinity;
  for (const list of values)
    for (const v of list)
      if (Number.isFinite(v)) {
        min = Math.min(min, v);
        max = Math.max(max, v);
      }
  if (min > max) return [0, 1];
  if (max - min <= 1e-9 * Math.max(Math.abs(max), Math.abs(min), 1e-9)) {
    const pad = Math.abs(max) / 10 || 1;
    return [min - pad, max + pad];
  }
  return [min, max];
}

function ticks(min: number, max: number, log: boolean): number[] {
  if (log && max / min >= 10) {
    const list = [];
    for (let e = Math.ceil(Math.log10(min) - 1e-9); 10 ** e <= max * (1 + 1e-9); e++) list.push(10 ** e);
    return list;
  }
  const raw = (max - min) / 5;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * [1, 2, 5, 10].find((m) => m * power >= raw)!;
  const list = [];
  for (let v = Math.ceil(min / step) * step; v <= max + step * 1e-6; v += step) list.push(Number(v.toPrecision(12)));
  return list;
}

export function Chart({ title, series, xUnit, yUnit, xLabel, logX = false, path = false, more }: Props) {
  const [at, setAt] = useState<number>();
  const [x0, x1] = extent(series.map((s) => s.x));
  const [low, high] = extent(series.map((s) => s.y));
  const y0 = low - (high - low) * 0.05;
  const y1 = high + (high - low) * 0.05;
  const log = logX && x0 > 0 && x1 > x0;
  const fraction = (v: number) => (log ? Math.log(v / x0) / Math.log(x1 / x0) : (v - x0) / (x1 - x0));
  const sx = (v: number) => LEFT + fraction(v) * (WIDTH - LEFT - RIGHT);
  const sy = (v: number) => TOP + ((y1 - v) / (y1 - y0)) * (HEIGHT - TOP - BOTTOM);
  const tick = (v: number, unit: string) => format(v, unit).trim();

  function move(event: PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * WIDTH;
    const py = ((event.clientY - box.top) / box.height) * HEIGHT;
    let best = 0;
    let distance = Infinity;
    series[0].x.forEach((v, i) => {
      const d = path ? Math.hypot(sx(v) - px, sy(series[0].y[i]) - py) : Math.abs(sx(v) - px);
      if (d < distance) [best, distance] = [i, d];
    });
    setAt(best);
  }

  const point = at !== undefined && at < series[0].x.length ? at : undefined;
  return (
    <figure className="chart">
      <figcaption>
        {title}
        {series.length > 1 && !path && series.map((s, i) => (
          <span key={s.name} className="key"><i className={`swatch s${i}`} />{s.name}</span>
        ))}
      </figcaption>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={title}
           onPointerMove={move} onPointerLeave={() => setAt(undefined)}>
        {ticks(y0, y1, false).map((v) => (
          <g key={v}>
            <line className={v === 0 ? "axis" : "grid"} x1={LEFT} x2={WIDTH - RIGHT} y1={sy(v)} y2={sy(v)} />
            <text x={LEFT - 6} y={sy(v) + 4} textAnchor="end">{tick(v, yUnit)}</text>
          </g>
        ))}
        {ticks(x0, x1, log).map((v) => (
          <g key={v}>
            <line className="grid" x1={sx(v)} x2={sx(v)} y1={TOP} y2={HEIGHT - BOTTOM} />
            <text x={sx(v)} y={HEIGHT - BOTTOM + 15} textAnchor="middle">{tick(v, xUnit)}</text>
          </g>
        ))}
        <text x={(LEFT + WIDTH - RIGHT) / 2} y={HEIGHT - 4} textAnchor="middle">{xLabel}</text>
        {series.map((s, i) => (
          <polyline key={s.name} className={`trace s${i}`}
                    points={s.x.map((v, k) => `${sx(v)},${sy(s.y[k])}`).join(" ")} />
        ))}
        {point !== undefined && (
          <>
            {!path && <line className="cursor" x1={sx(series[0].x[point])} x2={sx(series[0].x[point])} y1={TOP} y2={HEIGHT - BOTTOM} />}
            {series.map((s, i) => <circle key={s.name} className={`dot s${i}`} r="4" cx={sx(s.x[point])} cy={sy(s.y[point])} />)}
          </>
        )}
      </svg>
      <p className="at" aria-live="off">
        {point === undefined ? "Point at the plot to read values." : (
          <>
            {path ? "X" : xLabel} {format(series[0].x[point], xUnit)}
            {series.map((s) => <span key={s.name}>, {path ? "Y" : s.name} {format(s.y[point], yUnit)}</span>)}
            {more?.(point)}
          </>
        )}
      </p>
    </figure>
  );
}
