import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import * as core from "../../../core/instruments/multimeter";
import { along, dots, type Point } from "../../../core/instruments/path";
import { Choice } from "./Knob";
import { HowItWorks, TryIt } from "./Panel";

type Side = "red" | "black";

const SOCKET_AT: Record<core.Socket, Point> = { ma: [62, 372], com: [132, 372], v: [202, 372] };
const SPOT_AT: Record<core.Spot, Point> = { P: [410, 96], B: [530, 96], C: [710, 96], G: [710, 330], E: [820, 120], F: [820, 300] };
const REST: Record<Side, Point> = { red: [560, 226], black: [470, 226] };
const DIAL_AT = { x: 132, y: 224 };

const nearest = <K extends string>(places: Record<K, Point>, [x, y]: Point, within: number): K | undefined => {
  const found = (Object.keys(places) as K[]).map((k) => ({ k, d: Math.hypot(places[k][0] - x, places[k][1] - y) })).sort((a, b) => a.d - b.d)[0];
  return found.d <= within ? found.k : undefined;
};

/** The rotary switch: click a setting, or turn it with the arrow keys. */
function Dial({ value, onChange }: { value: core.Dial; onChange: (d: core.Dial) => void }) {
  const at = core.DIALS.findIndex(([d]) => d === value);
  const angle = (i: number) => -126 + 42 * i;
  const key = (e: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    onChange(core.DIALS[Math.min(core.DIALS.length - 1, Math.max(0, at + step))][0]);
  };
  return (
    <g transform={`translate(${DIAL_AT.x} ${DIAL_AT.y})`}>
      {core.DIALS.map(([d, name], i) => {
        const a = (angle(i) * Math.PI) / 180;
        return (
          <text key={d} className={d === value ? "dial-name on" : "dial-name"} x={76 * Math.sin(a)} y={-72 * Math.cos(a) + 5} textAnchor="middle"
                onClick={() => onChange(d)}>{name}</text>
        );
      })}
      <g className="dial" role="slider" tabIndex={0} aria-label="Dial" aria-valuemin={0} aria-valuemax={core.DIALS.length - 1} aria-valuenow={at}
         aria-valuetext={core.DIALS[at][1]} onKeyDown={key}
         onClick={() => onChange(core.DIALS[(at + 1) % core.DIALS.length][0])}>
        <circle r="46" />
        <path className="pointer" d="M0 -42V26" transform={`rotate(${angle(at)})`} />
      </g>
    </g>
  );
}

function Panel() {
  const [meter, setMeter] = useState(core.START);
  const [loose, setLoose] = useState(REST);
  const [held, setHeld] = useState<{ side: Side; end: "plug" | "probe"; at: Point }>();
  const drawing = useRef<SVGSVGElement>(null);
  const now = core.reading(meter);
  const fault = !held && core.blows(meter) ? core.FAULT : undefined;

  const place = (e: PointerEvent): Point => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(drawing.current!.getScreenCTM()!.inverse());
    return [Math.min(870, Math.max(10, p.x)), Math.min(400, Math.max(10, p.y))];
  };
  const touch = (side: Side, spot?: core.Spot) => setMeter((m) => ({ ...m, [side]: { ...m[side], spot } }));
  const drop = () => {
    if (!held) return;
    if (held.end === "plug") {
      const socket = nearest(SOCKET_AT, held.at, 45);
      if (socket) setMeter((m) => core.plug(m, held.side, socket));
    } else {
      const spot = nearest(SPOT_AT, held.at, 32);
      touch(held.side, spot);
      if (!spot) setLoose((l) => ({ ...l, [held.side]: held.at }));
    }
    setHeld(undefined);
  };
  const grab = (side: Side, end: "plug" | "probe") => ({
    onPointerDown: (e: PointerEvent) => {
      e.preventDefault();
      drawing.current!.setPointerCapture(e.pointerId);
      setHeld({ side, end, at: place(e) });
    },
  });

  function lead(side: Side) {
    const { socket, spot } = meter[side];
    const from = held?.side === side && held.end === "plug" ? held.at : SOCKET_AT[socket];
    const tip = held?.side === side && held.end === "probe" ? held.at : spot ? SPOT_AT[spot] : loose[side];
    // Each probe leans its own way, so that two on one part stay apart.
    const lean = side === "red" ? 28 : -28;
    const tail: Point = [tip[0] + (side === "red" ? 34 : -34), tip[1] + 64];
    return (
      <g key={side} className={`lead-${side}`}>
        <path className="cable" d={`M${from[0]} ${from[1]}C${from[0]} ${from[1] + 60} ${tail[0]} ${tail[1] + 90} ${tail[0]} ${tail[1]}`} />
        <g className="grab" {...grab(side, "plug")}><rect className="plug" x={from[0] - 10} y={from[1] - 10} width="20" height="26" rx="5" /></g>
        <g className="grab" transform={`translate(${tip[0]} ${tip[1]}) rotate(${-lean})`} {...grab(side, "probe")}>
          <path className="needle" d="M0 0V20" />
          <rect className="plug" x="-7" y="18" width="14" height="54" rx="6" />
          <rect x="-16" y="-10" width="32" height="90" fill="transparent" />
        </g>
      </g>
    );
  }

  const select = (side: Side) => (
    <div className="lead-row" key={side}>
      <strong>{side === "red" ? "Red lead" : "Black lead"}</strong>
      <label>
        plugged into{" "}
        <select value={meter[side].socket} onChange={(e) => setMeter(core.plug(meter, side, e.target.value as core.Socket))}>
          {core.SOCKETS.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
        </select>
      </label>
      <label>
        touching{" "}
        <select value={meter[side].spot ?? ""} onChange={(e) => touch(side, (e.target.value || undefined) as core.Spot | undefined)}>
          <option value="">nothing</option>
          {core.SPOTS.map(([s, name]) => <option key={s} value={s}>{name}</option>)}
        </select>
      </label>
    </div>
  );

  return (
    <TryIt tasks={core.TASKS} state={meter} hint="Drag the leads, or use the menus. The dial also turns with the arrow keys." fault={fault}
           onReset={() => setMeter((m) => ({ ...m, red: { ...m.red, spot: undefined }, black: { ...m.black, spot: undefined } }))}>
      <div className="wide-drawing" data-scroll>
        <svg ref={drawing} className="meter" viewBox="0 0 880 450" role="group" aria-label="A multimeter and a test board"
             onPointerMove={(e) => held && setHeld({ ...held, at: place(e) })} onPointerUp={drop} onPointerCancel={() => setHeld(undefined)}>
          <rect className="case" x="14" y="8" width="236" height="396" rx="18" />
          <rect className="lcd" x="34" y="26" width="196" height="76" rx="6" />
          <text className="digits" x="174" y="82" textAnchor="end">{now.display}</text>
          <text className="unit" x="222" y="82" textAnchor="end">{now.unit}</text>
          {now.beep && <text className="unit" x="222" y="48" textAnchor="end">beep</text>}
          <Dial value={meter.dial} onChange={(dial) => setMeter({ ...meter, dial })} />
          {core.SOCKETS.map(([s, name]) => (
            <g key={s}>
              <circle className="socket" cx={SOCKET_AT[s][0]} cy={SOCKET_AT[s][1]} r="15" />
              <text x={SOCKET_AT[s][0]} y={SOCKET_AT[s][1] - 22} textAnchor="middle">{name}</text>
            </g>
          ))}

          <rect className="board" x="284" y="22" width="586" height="350" rx="10" />
          <path className="wire hot" d="M330 184V96H410" />
          <path className="wire" d="M530 96H580M660 96H710V160M710 270V330H330V234" />
          <circle className="piece" cx="330" cy="209" r="25" />
          <text x="330" y="205" textAnchor="middle">+</text><text x="330" y="226" textAnchor="middle">−</text>
          <text x="364" y="214">9 V {meter.power ? "" : "(off)"}</text>
          {meter.link ? <path className="wire link" d="M410 96C430 62 510 62 530 96" /> : <path className="wire gap" d="M418 96H522" />}
          <text x="470" y="58" textAnchor="middle">{meter.link ? "Link" : "Link out"}</text>
          <rect className="piece" x="580" y="84" width="80" height="24" /><text x="620" y="74" textAnchor="middle">1 kΩ</text>
          <rect className="piece" x="698" y="160" width="24" height="110" /><text x="688" y="220" textAnchor="end">2.2 kΩ</text>
          <path className="wire" d="M820 120V188M820 232V300M804 232H836" />
          <path className="piece" d="M804 188H836L820 232Z" /><text x="846" y="215">D</text>
          {core.SPOTS.map(([s]) => <circle key={s} className="spot-pad" cx={SPOT_AT[s][0]} cy={SPOT_AT[s][1]} r="8" />)}
          {(["black", "red"] as const).map(lead)}
        </svg>
      </div>
      <div className="controls meter-controls">
        <Choice label="Board power" value={meter.power ? "on" : "off"} options={[["on", "On"], ["off", "Off"]]}
                onChange={(v) => setMeter({ ...meter, power: v === "on" })} />
        <Choice label="Link" value={meter.link ? "in" : "out"} options={[["in", "In"], ["out", "Out"]]}
                onChange={(v) => setMeter({ ...meter, link: v === "in" })} />
        <div>{(["red", "black"] as const).map(select)}</div>
      </div>
      <p className={now.warning ? "off-note meter-note" : "meter-note"} role="status">
        {now.warning ?? (now.beep ? "It beeps: the two points are joined." : "Drag a probe or a plug, or use the menus. Click the dial or a setting to turn it.")}
      </p>
    </TryIt>
  );
}

const LOOP: Point[] = [[130, 230], [130, 90], [560, 90], [560, 300], [130, 300], [130, 230]];

function Film({ stage, time }: { stage: number; time: number }) {
  const { loop, branch } = core.flow(stage);
  const inLine = stage === 2;
  const across: Point[] = stage === 1 ? [[560, 130], [700, 130], [700, 260], [560, 260]] : [[130, 110], [250, 110], [250, 280], [130, 280]];
  const middle = along(across, 0.5);
  const hasBranch = stage === 1 || stage === 3;
  return (
    <svg viewBox="0 0 860 370" role="img" aria-label="Current moving round a circuit with a meter">
      <path className="line" d="M130 175V90H560V160M560 230V300H130V215" />
      <path className="line" strokeWidth="4" d="M108 182H152M118 200H142" /><path className="line hot" d="M108 182H152" />
      <text x="60" y="196">Supply</text>
      {hasBranch && <path className={`line ${stage === 3 ? "hot" : "cool"}`} d={`M${across.map((p) => p.join(" ")).join("L")}`} />}
      {dots(18, time * loop).map((d, i) => <circle key={i} className="charge" cx={along(LOOP, d)[0]} cy={along(LOOP, d)[1]} r="5" />)}
      {hasBranch && dots(stage === 1 ? 1 : 16, time * branch).map((d, i) => (
        <circle key={i} className="charge" cx={along(across, d)[0]} cy={along(across, d)[1]} r="5" />
      ))}
      <rect className="body" x="543" y="155" width="34" height="80" /><text x="528" y="200" textAnchor="end">Resistor</text>
      {hasBranch && (
        <>
          <circle className="body" cx={middle[0]} cy={middle[1]} r="28" />
          <text className="letter" x={middle[0]} y={middle[1] + 8} textAnchor="middle">{stage === 1 ? "V" : "A"}</text>
          <text x={middle[0] + 42} y={middle[1] + 5}>{stage === 1 ? "Across: volts" : "Never do this"}</text>
        </>
      )}
      {inLine && (
        <>
          <circle className="body" cx="345" cy="90" r="28" /><text className="letter" x="345" y="98" textAnchor="middle">A</text>
          <text x="345" y="46" textAnchor="middle">In line: amperes</text>
        </>
      )}
    </svg>
  );
}

export default function Multimeter() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.METER_STAGES}>{(stage, _progress, time) => <Film stage={stage} time={time} />}</HowItWorks>
    </>
  );
}
