import { STEPS, MOST, ohmsOf, turn, type Dials } from "../../../core/instruments/decadeBox";
import { angleOf, SWING } from "../../../core/instruments/needle";
import { Knob } from "./Knob";

const at = (degrees: number, radius: number): [number, number] =>
  [radius * Math.sin((degrees * Math.PI) / 180), -radius * Math.cos((degrees * Math.PI) / 180)];
const mark = (degrees: number, from: number, to: number) => `M${at(degrees, from).join(" ")}L${at(degrees, to).join(" ")}`;

/** The face of an analogue meter. `share` is where the pointer stands: 0 at the left end, 1 at the right. */
export function Face({ figures, between, share, unit, label }: {
  /** The printed figures, left to right, evenly spaced. */
  figures: readonly string[];
  /** Small divisions from one figure to the next. */
  between: number;
  share: number; unit: string; label: string;
}) {
  const count = (figures.length - 1) * between;
  const place = (i: number) => -SWING + (2 * SWING * i) / count;
  return (
    <svg className="face" viewBox="0 0 300 196" role="img" aria-label={label}>
      <rect className="case" x="2" y="2" width="296" height="192" rx="10" />
      <g transform="translate(150 186)">
        <path className="scale" d={`M${at(-SWING, 138).join(" ")}A138 138 0 0 1 ${at(SWING, 138).join(" ")}`} />
        {Array.from({ length: count + 1 }, (_, i) => (
          <path key={i} className={i % between === 0 ? "scale main" : "scale"}
                d={mark(place(i), 138, i % between === 0 ? 122 : i % (between / 2) === 0 ? 127 : 131)} />
        ))}
        {figures.map((figure, i) => {
          const [x, y] = at(place(i * between), 154);
          return <text key={figure} x={x} y={y + 5} textAnchor="middle">{figure}</text>;
        })}
        {/* Beside the hub, below the lowest the pointer can go. */}
        <text className="unit" x="98" y="-14" textAnchor="middle">{unit}</text>
        <g className="needle" style={{ transform: `rotate(${angleOf(share)}deg)` }}><path d="M0 0V-134" /></g>
        <path className="hub" d="M-24 6A24 24 0 0 1 24 6Z" />
      </g>
    </svg>
  );
}

/** The four dials of a decade box, and their sum. */
export function DecadeDials({ dials, onChange }: { dials: Dials; onChange: (dials: Dials) => void }) {
  return (
    <>
      <div className="dial-row">
        {STEPS.map((step, i) => (
          <Knob key={step} label={`× ${step}`} min={0} max={MOST} value={dials[i]} text={String(dials[i])}
                onChange={(to) => onChange(turn(dials, i, to))} />
        ))}
      </div>
      <p className="sum">{STEPS.map((step, i) => dials[i] * step).join(" + ")} = <strong>{ohmsOf(dials)} Ω</strong></p>
    </>
  );
}

/** A spiral spring that winds up as its inner end turns. */
const spiral = (degrees: number) =>
  Array.from({ length: 61 }, (_, i) => {
    const share = i / 60;
    const [x, y] = at(share * 720 + degrees * (1 - share), 7 + 24 * share);
    return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join("");

/**
 * A coil between the poles of a magnet, seen along its axis, in a space 420 by 340.
 * `flow` is the current, -1 to 1: out of the page on the left and into it on the right when positive.
 */
export function MovingCoil({ flow, share, ends }: { flow: number; share: number; ends: readonly [string, string, string] }) {
  const angle = angleOf(share);
  const sides = [-1, 1].map((side) => ({ side, x: 62 * side * Math.cos((angle * Math.PI) / 180), y: 62 * side * Math.sin((angle * Math.PI) / 180) }));
  const push = 46 * flow;
  return (
    <g transform="translate(210 246)">
      <path className="line" d={`M${at(-SWING, 196).join(" ")}A196 196 0 0 1 ${at(SWING, 196).join(" ")}`} />
      {[-SWING, 0, SWING].map((a, i) => (
        <g key={a}>
          <path className="line" d={mark(a, 196, 182)} />
          <text x={at(a, 216)[0]} y={at(a, 216)[1] + 5} textAnchor="middle">{ends[i]}</text>
        </g>
      ))}
      <path className="body north" d="M-190 -62H-64A90 90 0 0 0 -64 62H-190Z" />
      <path className="body south" d="M190 -62H64A90 90 0 0 1 64 62H190Z" />
      <text className="letter" x="-150" y="8" textAnchor="middle">N</text><text className="letter" x="150" y="8" textAnchor="middle">S</text>
      <circle className="body" r="46" />
      <path className="hair" d={spiral(angle)} />
      {["coil-edge", "coil"].map((name) => <path key={name} className={name} d={`M${sides[0].x} ${sides[0].y}L${sides[1].x} ${sides[1].y}`} />)}
      <path className="pointer" d={mark(angle, 0, 188)} />
      {sides.map(({ side, x, y }) => {
        const out = flow * side < 0; // towards you
        return (
          <g key={side} transform={`translate(${x} ${y})`}>
            <circle className="body" r="11" />
            {Math.abs(flow) > 0.02 && (out ? <circle className="charge" r="4" /> : <path className="line hot" d="M-5 -5L5 5M5 -5L-5 5" />)}
            {Math.abs(push) > 4 && (
              <path className="line cool" strokeWidth="4"
                    d={`M0 ${15 * side * Math.sign(push)}v${push * side}m-7 ${-8 * Math.sign(push * side)}l7 ${8 * Math.sign(push * side)}l7 ${-8 * Math.sign(push * side)}`} />
            )}
          </g>
        );
      })}
    </g>
  );
}
