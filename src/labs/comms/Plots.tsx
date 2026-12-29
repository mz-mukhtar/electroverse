import { useState } from "react";
import { theoretical, type Point } from "./bpsk";

export const short = (v: number) => (v === 0 ? "0" : v >= 0.01 ? v.toFixed(4) : v.toExponential(2));

const W = 640, H = 340, LEFT = 60, RIGHT = 16, TOP = 10, BOTTOM = 40;

export function BerPlot({ points }: { points: Point[] }) {
  const [at, setAt] = useState<number>();
  const x0 = points[0].ebn0Db - 0.5;
  const x1 = points[points.length - 1].ebn0Db + 0.5;
  const smallest = Math.min(...points.map((p) => Math.min(p.theory, p.low || p.high)));
  const bottom = Math.max(-12, Math.floor(Math.log10(smallest)));
  const sx = (v: number) => LEFT + ((v - x0) / (x1 - x0)) * (W - LEFT - RIGHT);
  const sy = (v: number) => TOP + (Math.max(Math.log10(v), bottom) / bottom) * (H - TOP - BOTTOM);
  const curve = Array.from({ length: 201 }, (_, i) => x0 + (i / 200) * (x1 - x0));
  const every = Math.ceil((x1 - x0) / 10);
  const point = at === undefined ? undefined : points[at];

  return (
    <figure className="comms-plot">
      <figcaption>
        Bit error rate
        <span className="key"><i className="line" />theory</span>
        <span className="key"><i className="mark" />simulated, with 95% interval</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Bit error rate against Eb/N0">
        {Array.from({ length: 1 - bottom }, (_, i) => -i).map((e) => (
          <g key={e}>
            <line className="grid" x1={LEFT} x2={W - RIGHT} y1={sy(10 ** e)} y2={sy(10 ** e)} />
            <text x={LEFT - 6} y={sy(10 ** e) + 4} textAnchor="end">{e === 0 ? "1" : `1e${e}`}</text>
          </g>
        ))}
        {Array.from({ length: Math.floor((Math.floor(x1) - Math.ceil(x0)) / every) + 1 }, (_, i) => Math.ceil(x0) + i * every).map((v) => (
          <g key={v}>
            <line className="grid" x1={sx(v)} x2={sx(v)} y1={TOP} y2={H - BOTTOM} />
            <text x={sx(v)} y={H - BOTTOM + 15} textAnchor="middle">{v}</text>
          </g>
        ))}
        <text x={(LEFT + W - RIGHT) / 2} y={H - 6} textAnchor="middle">Eb/N0 (dB)</text>
        <polyline className="theory" points={curve.filter((v) => theoretical(v) >= 10 ** bottom).map((v) => `${sx(v)},${sy(theoretical(v))}`).join(" ")} />
        {points.map((p, i) => (
          <g key={p.ebn0Db} onPointerEnter={() => setAt(i)}>
            <rect x={sx(p.ebn0Db) - 8} y={TOP} width="16" height={H - TOP - BOTTOM} fill="transparent" />
            <line className="interval" x1={sx(p.ebn0Db)} x2={sx(p.ebn0Db)} y1={sy(p.high)} y2={sy(p.low || 10 ** bottom)} />
            {p.errors > 0 ? (
              <circle className="sim" cx={sx(p.ebn0Db)} cy={sy(p.ber)} r="4" />
            ) : (
              // No errors seen: the rate is somewhere below the top of the interval.
              <path className="sim" d={`M${sx(p.ebn0Db) - 5} ${sy(p.high)}h10l-5 8z`} />
            )}
          </g>
        ))}
      </svg>
      <p className="at">
        {point
          ? `${point.ebn0Db} dB: ${point.errors} errors in ${point.bits} bits, BER ${short(point.ber)} (${short(point.low)} to ${short(point.high)}), theory ${short(point.theory)}`
          : "Point at a result to read it. A triangle means no errors were seen: only an upper bound."}
      </p>
    </figure>
  );
}

export function Constellation({ point }: { point: Point }) {
  const size = 320, half = 3;
  const scale = (v: number) => (Math.max(-half, Math.min(half, v)) / half) * (size / 2 - 8);
  return (
    <figure className="comms-plot constellation">
      <figcaption>
        Constellation at {point.ebn0Db} dB
        <span className="key"><i className="dot zero" />sent 0</span>
        <span className="key"><i className="dot one" />sent 1</span>
      </figcaption>
      <svg viewBox={`${-size / 2} ${-size / 2} ${size} ${size}`} role="img" aria-label="Received symbols">
        <line className="boundary" x1="0" x2="0" y1={-size / 2} y2={size / 2} />
        <line className="grid" x1={-size / 2} x2={size / 2} y1="0" y2="0" />
        {point.received.map(([i, q, bit], k) => (
          <circle key={k} className={bit ? "one" : "zero"} cx={scale(i)} cy={-scale(q)} r="1.6" />
        ))}
        {[-1, 1].map((v) => <path key={v} className="ideal" d={`M${scale(v) - 6} 0h12M${scale(v)} -6v12`} />)}
        <text x={scale(-1)} y="34" textAnchor="middle">-1</text>
        <text x={scale(1)} y="34" textAnchor="middle">+1</text>
      </svg>
      <p className="at">
        In-phase across, quadrature up. The first {point.received.length} of {point.bits} symbols. The dashed line is
        the decision boundary; the quadrature noise does not affect the decision.
      </p>
    </figure>
  );
}
