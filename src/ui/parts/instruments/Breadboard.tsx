import { useState, type KeyboardEvent } from "react";
import * as core from "../../../core/instruments/breadboard";
import { along, dots, type Point } from "../../../core/instruments/path";
import { Choice } from "./Knob";
import { HowItWorks, TryIt } from "./Panel";

type Tool = "look" | core.Kind | "remove";
const TOOLS: [Tool, string][] = [["look", "Look"], ["jumper", "Jumper"], ["resistor", "Resistor"], ["led", "LED"], ["remove", "Remove"]];
const HINTS: Record<Tool, string> = {
  look: "Click a hole: every hole joined to it lights up.",
  jumper: "Click a hole for each end of the wire.",
  resistor: "Click a hole for each leg of the 330 Ω resistor. Either way round is fine.",
  led: "Click a hole for the LED's long leg (+) first, then one for its short leg.",
  remove: "Click a part, or a hole with a leg in it, to take the part out.",
};

const ROW_Y: Record<core.Row, number> = {
  P: 34, N: 60, a: 108, b: 134, c: 160, d: 186, e: 212, f: 256, g: 282, h: 308, i: 334, j: 360, p: 408, n: 434,
};
const at = (hole: core.Hole): Point => [44 + 41 * core.columnOf(hole), ROW_Y[core.rowOf(hole)]];

/** A part between two points: a wire's arc, or legs with a body in the middle. */
function PartArt({ kind, from, to, wire, lit }: { kind: core.Kind; from: Point; to: Point; wire?: string; lit?: boolean }) {
  const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
  const size = Math.hypot(dx, dy);
  const turn = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (kind === "jumper") {
    // The wire bows to one side, so that it does not hide the holes between its ends.
    const bow = Math.min(34, 10 + size / 7) / (size || 1);
    const middle = [(from[0] + to[0]) / 2 + dy * bow, (from[1] + to[1]) / 2 - dx * bow];
    return <path className={`jumper ${wire ?? ""}`} d={`M${from[0]} ${from[1]}Q${middle[0]} ${middle[1]} ${to[0]} ${to[1]}`} />;
  }
  const body = Math.min(50, Math.max(20, size * 0.6));
  return (
    <g transform={`translate(${from[0]} ${from[1]}) rotate(${turn})`}>
      <path className="leg" d={`M0 0H${size}`} />
      {kind === "resistor" ? (
        <>
          <rect className="resistor-body" x={(size - body) / 2} y="-8" width={body} height="16" rx="5" />
          <path className="resistor-bands" d={[0.25, 0.45, 0.65].map((s) => `M${(size - body) / 2 + body * s} -8V8`).join("")} />
        </>
      ) : (
        <>
          {lit && <circle className="halo" cx={size / 2} r="30" />}
          {/* The flat side marks the short leg, as on the real part. */}
          <path className={lit ? "led lit" : "led"} d={`M${size / 2 + 10} -9A13 13 0 1 0 ${size / 2 + 10} 9Z`} />
          <text className="polarity" x={size / 2 - 4} y="5" textAnchor="middle" transform={`rotate(${-turn} ${size / 2 - 4} 0)`}>+</text>
        </>
      )}
    </g>
  );
}

function Panel() {
  const [board, setBoard] = useState(core.START);
  const [tool, setTool] = useState<Tool>("look");
  const [first, setFirst] = useState<core.Hole>();
  const [cursor, setCursor] = useState<core.Hole>("a1");
  const [refused, setRefused] = useState<string>();
  const lights = board.selected ? core.joined(board, board.selected) : undefined;
  const result = board.checked ? core.verdict(board) : undefined;
  const shared = core.sharing(board);

  function choose(next: Tool) {
    setTool(next);
    setFirst(undefined);
    setRefused(undefined);
  }

  function press(hole: core.Hole) {
    setCursor(hole);
    setRefused(undefined);
    if (tool === "look") return setBoard({ ...board, selected: hole });
    if (tool === "remove") {
      const part = board.parts.find((p) => p.from === hole || p.to === hole);
      return part ? setBoard(core.remove(board, part)) : setRefused(`Nothing is in ${core.nameOf(hole)}.`);
    }
    if (!first) return setFirst(hole);
    const next = core.place({ ...board, selected: undefined }, { kind: tool, from: first, to: hole });
    if (typeof next === "string") return setRefused(next);
    setBoard(next);
    setFirst(undefined);
  }

  function key(e: KeyboardEvent) {
    const [row, column] = [core.ROWS.indexOf(core.rowOf(cursor)), core.columnOf(cursor)];
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (move) {
      const next = [Math.min(core.ROWS.length - 1, Math.max(0, row + move[0])), Math.min(core.COLUMNS, Math.max(1, column + move[1]))];
      setCursor(`${core.ROWS[next[0]]}${next[1]}`);
    } else if (e.key === "Enter" || e.key === " ") press(cursor);
    else if (e.key === "Escape") setFirst(undefined);
    else return;
    e.preventDefault();
  }

  const bad = refused ?? (first ? undefined : result && !result.lit ? result.message : shared);
  const message = bad
    ?? (first ? `One leg is in ${core.nameOf(first)}. Now click a hole for the other.` : result?.message ?? HINTS[tool]);
  const [cx, cy] = at(cursor);

  return (
    <TryIt tasks={core.TASKS} state={board} hint="Click a hole, or select the board and use the arrow keys and Enter."
           fault={result?.fault ? result.message : undefined} onReset={() => setBoard({ ...board, checked: false })}>
      <div className="controls board-tools">
        <Choice label="Tool" value={tool} options={TOOLS} onChange={choose} />
        <button type="button" className="run" onClick={() => { setFirst(undefined); setRefused(undefined); setBoard({ ...board, checked: true }); }}>Check the circuit</button>
        <button type="button" onClick={() => { setBoard(core.START); choose("look"); }}>Clear the board</button>
      </div>
      <p className={bad ? "off-note board-note" : "board-note"} role="status">{message}</p>
      <div className="wide-drawing" data-scroll>
        <svg className="breadboard" viewBox="0 0 900 462" role="application" tabIndex={0} onKeyDown={key}
             aria-label={`Breadboard. The arrow keys move between holes and Enter chooses one. At ${core.nameOf(cursor)}.`}>
          <rect className="base" x="4" y="4" width="892" height="454" rx="10" />
          <rect className="gap" x="4" y="227" width="892" height="14" />
          {(["P", "p"] as const).map((r) => <path key={r} className="rail plus" d={`M70 ${ROW_Y[r] - 14}H880`} />)}
          {(["N", "n"] as const).map((r) => <path key={r} className="rail minus" d={`M70 ${ROW_Y[r] + 14}H880`} />)}
          {core.ROWS.map((r) => (
            <text key={r} x={r === "P" || r === "N" ? 60 : 50} y={ROW_Y[r] + 5} textAnchor="end">
              {r === "P" ? "5 V +" : r === "N" ? "0 V −" : r === "p" ? "+" : r === "n" ? "−" : r}
            </text>
          ))}
          {Array.from({ length: core.COLUMNS }, (_, i) => (
            <text key={i} className="column" x={at(`a${i + 1}`)[0]} y="92" textAnchor="middle">{i + 1}</text>
          ))}
          {core.HOLES.map((hole) => {
            const [x, y] = at(hole);
            return (
              <g key={hole} data-hole={hole} onClick={() => press(hole)}>
                <rect x={x - 20.5} y={y - 13} width="41" height="26" fill="transparent" />
                <rect className={hole === first ? "hole first" : lights?.has(hole) ? "hole on" : "hole"} x={x - 6} y={y - 6} width="12" height="12" rx="2" />
              </g>
            );
          })}
          {board.parts.map((part) => {
            const reach = core.side(board, part.from);
            return (
              <g key={part.from} className={tool === "remove" ? "part-art removable" : "part-art"}
                 onClick={() => tool === "remove" && setBoard(core.remove(board, part))}>
                <PartArt kind={part.kind} from={at(part.from)} to={at(part.to)} lit={result?.lit}
                         wire={reach === "+" ? "to-plus" : reach === "−" ? "to-minus" : ""} />
              </g>
            );
          })}
          <rect className="cursor" x={cx - 13} y={cy - 12} width="26" height="24" rx="4" />
        </svg>
      </div>
    </TryIt>
  );
}

// --- The animation: ten columns seen from above, and one clip from the side.

const px = (column: number) => 30 + 46 * column;
const TOP = [132, 160, 188, 216, 244];
const [PLUS, MINUS] = [52, 84];
const ROUTE: Point[] = [
  [px(0.6), PLUS], [px(2), PLUS], [px(2), TOP[2]], [px(5), TOP[2]], [px(5), TOP[3]], [px(8), TOP[3]], [px(8), MINUS], [px(0.6), MINUS],
];

function Film({ stage, progress, time }: { stage: number; progress: number; time: number }) {
  const { lift, leg, current } = core.under(stage, progress);
  const columns = Array.from({ length: 10 }, (_, i) => i + 1);
  const holes = columns.flatMap((c) => [PLUS, MINUS, ...TOP].map((y) => [px(c), y]));
  const tip = 70 + 190 * leg;
  const squeeze = tip > 196 ? 5 : 1;
  return (
    <svg className="board-film" viewBox="0 0 860 370" role="img" aria-label="A breadboard with its top lifted off, and one clip from the side">
      <rect className="body" x="36" y="26" width="488" height="244" rx="8" />
      {[PLUS, MINUS].map((y) => <rect key={y} className="clip" x={px(1) - 14} y={y - 8} width={px(10) - px(1) + 28} height="16" rx="3" />)}
      {columns.map((c) => <rect key={c} className={stage === 1 && c === 5 ? "clip chosen" : "clip"} x={px(c) - 9} y={TOP[0] - 14} width="18" height={TOP[4] - TOP[0] + 28} rx="3" />)}
      {holes.map(([x, y]) => <circle key={`${x} ${y}`} className="film-hole" cx={x} cy={y} r="3" opacity="0.6" />)}
      <g transform={`translate(0 ${-90 * lift})`} opacity={1 - lift}>
        <rect className="body" x="36" y="26" width="488" height="244" rx="8" />
        {holes.map(([x, y]) => <rect key={`${x} ${y}`} className="film-hole" x={x - 5} y={y - 5} width="10" height="10" rx="2" />)}
      </g>
      {current && <PartArt kind="jumper" from={[px(2), PLUS]} to={[px(2), TOP[0]]} wire="to-plus" />}
      {current && <PartArt kind="jumper" from={[px(8), TOP[0]]} to={[px(8), MINUS]} wire="to-minus" />}
      {leg > 0 && <g transform={`translate(0 ${-26 * (1 - leg)})`}><PartArt kind="resistor" from={[px(2), TOP[2]]} to={[px(5), TOP[2]]} /></g>}
      {current && <PartArt kind="led" from={[px(5), TOP[3]]} to={[px(8), TOP[3]]} lit />}
      {current && dots(16, time * 0.12).map((d, i) => { const [x, y] = along(ROUTE, d); return <circle key={i} className="charge" cx={x} cy={y} r="5" />; })}
      <text x="18" y={PLUS + 5}>+</text><text x="18" y={MINUS + 5}>−</text>

      <text x="700" y="22" textAnchor="middle">One hole from the side</text>
      <rect className="body" x="590" y="120" width="98" height="34" /><rect className="body" x="712" y="120" width="98" height="34" />
      <text className="soft" x="600" y="142">plastic</text>
      <path className="spring" d={`M668 318H700M668 318C668 260 ${697 - squeeze} 240 ${697 - squeeze} 206C${697 - squeeze} 190 686 180 680 170`} />
      <path className="spring" d={`M732 318H700M732 318C732 260 ${703 + squeeze} 240 ${703 + squeeze} 206C${703 + squeeze} 190 714 180 720 170`} />
      <text className="soft" x="744" y="250">spring clip</text>
      <path className="film-leg" d={`M700 ${tip - 150}V${tip}`} opacity={stage < 2 ? 0 : 1} />
    </svg>
  );
}

export default function Breadboard() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.BOARD_STAGES}>{(stage, progress, time) => <Film stage={stage} progress={progress} time={time} />}</HowItWorks>
    </>
  );
}
