import { useState } from "react";
import * as core from "../../../core/instruments/meters";
import { along, dots, type Point } from "../../../core/instruments/path";
import { format } from "../../../core/units";
import { Face, MovingCoil } from "./Analogue";
import { Choice } from "./Knob";
import { HowItWorks, TryIt } from "./Panel";

const NAMES: core.Name[] = ["ammeter", "voltmeter"];
const TITLES: Record<core.Name, string> = { ammeter: "Ammeter", voltmeter: "Voltmeter" };

/** Where a meter stands in the drawing, its two wires, and whether it lies along a wire or beside one. */
function spotOf(name: core.Name, bench: core.Bench): { x: number; y: number; wires: [string, string]; flat: boolean } | undefined {
  const amps = name === "ammeter";
  const both = bench.ammeter.place === "loop" && bench.voltmeter.place === "loop";
  switch (bench[name].place) {
    case "loop": return { x: both ? (amps ? 162 : 228) : 195, y: 70, wires: ["", ""], flat: true };
    case "r1": { const y = amps ? 200 : 140; return { x: 325, y, wires: [`M270 70V${y}H304`, `M346 ${y}H380V70`], flat: true }; }
    case "r2": { const x = amps ? 385 : 505; return { x, y: 162, wires: [`M440 100H${x}V141`, `M${x} 183V226H440`], flat: false }; }
    case "supply": { const x = amps ? 192 : 34; return { x, y: 165, wires: [`M95 100H${x}V144`, `M${x} 186V230H95`], flat: false }; }
  }
  return undefined;
}

function Circuit({ bench }: { bench: core.Bench }) {
  const now = core.solve(bench);
  const stopped = bench.voltmeter.place === "loop";
  const places = NAMES.map((n) => `${n} connected to ${core.PLACES.find(([p]) => p === bench[n].place)![1]}${bench[n].reversed ? ", reversed" : ""}`);
  return (
    <svg viewBox="0 0 540 280" role="img" aria-label={`10 volts with 1 kilohm and 2.2 kilohms in series. ${places.join("; ")}`}>
      <path className="wire thin" d="M95 155V70H440V262H95V177" />
      <path className="wire" d="M75 155H115" /><path className="wire" d="M85 177H105" />
      <text x="122" y="172">10 V</text><text x="72" y="146" textAnchor="end">+</text>
      <rect className="piece" x="285" y="59" width="80" height="22" /><text x="325" y="46" textAnchor="middle">1 kΩ{stopped && `: ${format(now.r1, "V")}`}</text>
      <rect className="piece" x="429" y="122" width="22" height="82" /><text x="420" y="160" textAnchor="end">2.2 kΩ</text>
      {stopped && <text x="420" y="182" textAnchor="end">{format(now.r2, "V")}</text>}
      {NAMES.map((name) => {
        const spot = spotOf(name, bench);
        if (!spot) return null;
        const { x, y, wires, flat } = spot;
        const [first, second] = bench[name].reversed ? ["−", "+"] : ["+", "−"];
        return (
          <g key={name}>
            {wires.map((d, i) => d && <path key={i} className={(i === 0) !== bench[name].reversed ? "wire hot thin" : "wire thin"} d={d} />)}
            <circle className="lamp" cx={x} cy={y} r="21" />
            <text x={x} y={y + 6} textAnchor="middle" style={{ fontWeight: 700 }}>{name === "ammeter" ? "A" : "V"}</text>
            {flat
              ? <><text className="sign" x={x - 26} y={y - 12} textAnchor="middle">{first}</text><text className="sign" x={x + 26} y={y - 12} textAnchor="middle">{second}</text></>
              : <><text className="sign" x={x + 12} y={y - 26}>{first}</text><text className="sign" x={x + 12} y={y + 37}>{second}</text></>}
          </g>
        );
      })}
    </svg>
  );
}

function Panel() {
  const [bench, setBench] = useState(core.START);
  const note = core.noteOf(bench);

  function meter(name: core.Name) {
    const now = bench[name];
    const set = (to: Partial<core.Meter>) => setBench(core.change(bench, name, to));
    const share = core.share(bench, name);
    const unit = core.UNITS[name];
    const figures = Array.from({ length: 6 }, (_, i) => String(Number(((now.range * i) / 5).toFixed(2))));
    const stands = share < -0.001 ? "against the left stop" : `at ${Number((Math.round(share * core.DIVISIONS) * now.range / core.DIVISIONS).toFixed(2))} ${unit}`;
    return (
      <div className="meter-half" key={name} role="group" aria-label={TITLES[name]}>
        <h3>{TITLES[name]}</h3>
        <Face figures={figures} between={core.DIVISIONS / 5} share={share} unit={unit} label={`${TITLES[name]}, ${now.range} ${unit} range. The pointer is ${stands}`} />
        <div className="controls">
          <label className="wide-label">
            <span className="name">Connected to</span>
            <select value={now.place} onChange={(e) => set({ place: e.target.value as core.Place })}>
              {core.PLACES.map(([place, words]) => <option key={place} value={place}>{words}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => set({ reversed: !now.reversed })}>Swap the leads</button>
          <Choice label="Range" value={now.range} options={core.RANGES[name].map((r) => [r, `${r} ${unit}`] as const)} onChange={(range) => set({ range })} />
          <label>
            <span className="name">Your reading, {unit}</span>
            <input type="text" inputMode="decimal" autoComplete="off" size={7} value={now.read} onChange={(e) => set({ read: e.target.value })} />
          </label>
        </div>
      </div>
    );
  }

  return (
    <TryIt tasks={core.TASKS} state={bench} fault={core.faultOf(bench)} onReset={() => setBench(core.recover)}
           hint="Choose where each meter goes, its range and its leads, then read the pointer.">
      <div className="meters-top">
        <div className="panel-art circuit-art"><Circuit bench={bench} /></div>
        <div>
          <p className={note ? "off-note meter-note" : "meter-note"} role="status">
            {note ?? "Place each meter with its menu below. The + and − beside a meter are its terminals."}
          </p>
          <button type="button" onClick={() => setBench(core.reverseOne)}>Set up a reversed meter</button>
        </div>
      </div>
      <div className="two-meters">{NAMES.map(meter)}</div>
    </TryIt>
  );
}

const Resistor = ({ x, y, name, up }: { x: number; y: number; name: string; up?: boolean }) => (
  <g>
    <rect className="body" x={x - 36} y={y - 13} width="72" height="26" />
    <text x={x} y={up ? y - 24 : y + 34} textAnchor="middle">{name}</text>
  </g>
);
const Dots = ({ path, count, moved }: { path: Point[]; count: number; moved: number }) =>
  dots(count, moved).map((d, i) => { const [x, y] = along(path, d); return <circle key={i} className="charge" cx={x} cy={y} r="5" />; });

const LOOP: Point[] = [[480, 200], [480, 90], [800, 90], [800, 290], [480, 290], [480, 200]];
const TAP: Point[] = [[800, 140], [680, 140], [680, 240], [800, 240]];

/** The circuit beside the coil: alone, with its shunt, with its series resistor, and both meters at work. */
function Beside({ stage, time }: { stage: number; time: number }) {
  if (stage === 0)
    return (
      <>
        <path className="line" d="M460 180H820" /><Dots path={[[460, 180], [820, 180]]} count={3} moved={time * 0.12} />
        <Resistor x={640} y={180} name="Coil, 1 kΩ" /><text className="letter" x="640" y="120" textAnchor="middle">0.1 mA</text>
      </>
    );
  if (stage === 1)
    return (
      <>
        <path className="line" d="M450 180H530M750 180H830M530 110V250M750 110V250M530 110H750M530 250H750" />
        <Dots path={[[450, 180], [530, 180], [530, 250], [750, 250], [750, 180], [830, 180]]} count={20} moved={time * 0.2} />
        <Dots path={[[530, 180], [530, 110], [750, 110], [750, 180]]} count={1} moved={time * 0.2} />
        <Resistor x={640} y={110} name="Coil, 1 kΩ: 0.1 mA" up /><Resistor x={640} y={250} name={`Shunt, ${core.shunt(5).toFixed(1)} Ω: 4.9 mA`} />
        <text className="letter" x="480" y="160" textAnchor="middle">5 mA</text>
      </>
    );
  if (stage === 2)
    return (
      <>
        <path className="line" d="M450 180H830" /><Dots path={[[450, 180], [830, 180]]} count={3} moved={time * 0.12} />
        <Resistor x={550} y={180} name={format(core.series(10), "Ω")} /><Resistor x={730} y={180} name="Coil, 1 kΩ" />
        <path className="line thin" d="M456 128H824M456 120V136M824 120V136" /><text className="letter" x="640" y="114" textAnchor="middle">10 V</text>
        <text x="640" y="260" textAnchor="middle">0.1 mA through both</text>
      </>
    );
  return (
    <>
      <path className="line" d="M480 180V90H800V290H480V204" /><path className="line" strokeWidth="4" d="M460 180H500M470 204H490" /><text x="510" y="198">10 V</text>
      <path className="line" d="M800 140H680V240H800" />
      <Dots path={LOOP} count={18} moved={time * 0.12} /><Dots path={TAP} count={1} moved={time * 0.03} />
      <circle className="body" cx="600" cy="90" r="24" /><text className="letter" x="600" y="98" textAnchor="middle">A</text><text x="600" y="52" textAnchor="middle">In line, 20 Ω</text>
      <circle className="body" cx="680" cy="190" r="24" /><text className="letter" x="680" y="198" textAnchor="middle">V</text><text x="666" y="230" textAnchor="end">Across, 100 kΩ</text>
      <rect className="body" x="787" y="152" width="26" height="76" /><text x="820" y="194">R</text>
    </>
  );
}

const FULL = ["0.1 mA", "5 mA", "10 V", ""];

function Film({ stage, progress, time }: { stage: number; progress: number; time: number }) {
  const share = core.film(stage, progress);
  return (
    <svg viewBox="0 0 860 370" role="img" aria-label="A moving coil, and what is joined to it to make an ammeter or a voltmeter">
      <MovingCoil flow={share} share={share} ends={["0", "", FULL[stage]]} />
      <Beside stage={stage} time={time} />
    </svg>
  );
}

export default function Meters() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.METERS_STAGES}>{(stage, progress, time) => <Film stage={stage} progress={progress} time={time} />}</HowItWorks>
    </>
  );
}
