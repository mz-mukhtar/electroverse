import { useState } from "react";
import * as core from "../../../core/instruments/galvanometer";
import { ohmsOf } from "../../../core/instruments/decadeBox";
import { along, dots, type Point } from "../../../core/instruments/path";
import { DecadeDials, Face, MovingCoil } from "./Analogue";
import { Choice } from "./Knob";
import { HowItWorks, TryIt } from "./Panel";

const FIGURES = ["0.15", "0.1", "0.05", "0", "0.05", "0.1", "0.15"].map((f, i) => (i < 3 ? `−${f}` : f));

/** A resistor on the slope between two corners of the bridge. */
const Arm = ({ x, y, lean, now }: { x: number; y: number; lean: number; now?: boolean }) => (
  <rect className={now ? "piece now" : "piece"} x="-32" y="-11" width="64" height="22" transform={`translate(${x} ${y}) rotate(${lean})`} />
);

function Wiring({ bridge }: { bridge: core.Bridge }) {
  return (
    <svg viewBox="0 0 420 300" role="img" aria-label={`A Wheatstone bridge: R1 and R2 100 ohms, R3 the decade box at ${ohmsOf(bridge.dials)} ohms, R4 unknown ${bridge.unknown + 1}`}>
      <path className="wire thin" d="M34 140V20H220L330 150L220 280H34V160M220 20L110 150L220 280M110 150H330" />
      <path className="wire" d="M16 140H52" /><path className="wire" d="M24 160H44" /><text x="58" y="156">6 V</text>
      <Arm x={176} y={72} lean={-50} /><Arm x={264} y={72} lean={50} />
      <Arm x={165} y={215} lean={50} now /><Arm x={275} y={215} lean={-50} />
      <text x="146" y="64" textAnchor="end">R1 100 Ω</text><text x="294" y="64">R2 100 Ω</text>
      <text x="136" y="226" textAnchor="end">R3, box</text><text x="136" y="246" textAnchor="end">{ohmsOf(bridge.dials)} Ω</text>
      <text x="304" y="226">R4, unknown {bridge.unknown + 1}</text><text x="304" y="246">? Ω</text>
      <circle className="lamp" cx="172" cy="150" r="21" /><text x="172" y="156" textAnchor="middle" style={{ fontWeight: 700 }}>G</text>
      <rect className={bridge.protection ? "piece" : "piece idle"} x="224" y="140" width="60" height="20" />
      {bridge.protection
        ? <><path className="wire thin" d="M210 150V122H226M282 122H298V150" /><path className="wire thin" d="M228 122L268 108" /></>
        : <path className="wire hot thin" d="M210 150V122H298V150" />}
      <text x="254" y="180" textAnchor="middle">4.7 kΩ{bridge.protection ? "" : ", out"}</text>
    </svg>
  );
}

function Panel() {
  const [bridge, setBridge] = useState(core.START);
  const told = core.told(bridge);
  return (
    <TryIt tasks={core.TASKS} state={bridge} fault={core.faultOf(bridge)} onReset={() => setBridge(core.recover)}>
      <div className="split-front">
        <div className="panel-art">
          <Face figures={FIGURES} between={5} share={core.pointer(bridge)} unit="mA" label={`Galvanometer. The pointer is ${told}`} />
          <Wiring bridge={bridge} />
        </div>
        <div>
          <div className="group">
            <h3>R3, the decade box</h3>
            <DecadeDials dials={bridge.dials} onChange={(dials) => setBridge({ ...bridge, dials })} />
          </div>
          <div className="group controls">
            <Choice label="Protection resistor" value={bridge.protection ? "in" : "out"} options={[["in", "In"], ["out", "Out"]]}
                    onChange={(v) => setBridge({ ...bridge, protection: v === "in" })} />
            <Choice label="R4" value={bridge.unknown} options={[[0, "Unknown 1"], [1, "Unknown 2"]]}
                    onChange={(unknown) => setBridge({ ...bridge, unknown })} />
          </div>
          <div className="group">
            <p className="meter-note" role="status">The pointer is {told}.</p>
          </div>
        </div>
      </div>
    </TryIt>
  );
}

const [TOP, LEFT, RIGHT, FOOT]: Point[] = [[650, 50], [530, 180], [770, 180], [650, 310]];
/** What the bridge at the side of the animation shows in each stage. */
const SAID = ["", "R3 a little too low", "R3 much too low", "R3 too high", "R3 = R4: balanced"];

function Film({ stage, progress, time }: { stage: number; progress: number; time: number }) {
  const flow = core.film(stage, progress);
  const middle: Point[] = flow > 0 ? [RIGHT, LEFT] : [LEFT, RIGHT];
  const arms: Point[][] = [[TOP, LEFT, FOOT], [TOP, RIGHT, FOOT]];
  return (
    <svg viewBox="0 0 860 370" role="img" aria-label="A coil turning between the poles of a magnet, and the bridge that feeds it">
      <MovingCoil flow={flow} share={0.5 + flow / 2} ends={["−", "0", "+"]} />
      <g opacity={stage ? 1 : 0.25}>
        <path className="line" d={`M${LEFT.join(" ")}L${TOP.join(" ")}L${RIGHT.join(" ")}L${FOOT.join(" ")}ZH${RIGHT[0]}M650 50V28M650 310V332`} />
        <text x="664" y="34">+</text><text x="664" y="338">−</text>
        {stage > 0 && arms.map((arm, k) => dots(7, time * 0.14).map((d, i) => {
          const [x, y] = along(arm, d);
          return <circle key={`${k} ${i}`} className="charge" cx={x} cy={y} r="5" />;
        }))}
        {Math.abs(flow) > 0.02 && dots(6, time * 0.3 * Math.abs([0, 0.4, 0.85, 0.85, 0][stage])).map((d, i) => {
          const [x, y] = along(middle, d);
          return <circle key={i} className="charge" cx={x} cy={y} r="5" />;
        })}
        {([[590, 115, -47, "R1"], [710, 115, 47, "R2"], [590, 245, 47, "R3"], [710, 245, -47, "R4"]] as const).map(([x, y, lean, name]) => (
          <g key={name}>
            <rect className={name === "R3" ? "body now" : "body"} x="-30" y="-11" width="60" height="22" transform={`translate(${x} ${y}) rotate(${lean})`} />
            <text x={x + (x < 650 ? -34 : 34)} y={y + (y < 180 ? -12 : 22)} textAnchor="middle">{name}</text>
          </g>
        ))}
        <circle className="body" cx="650" cy="180" r="22" /><text className="letter" x="650" y="188" textAnchor="middle">G</text>
        <text x="650" y="360" textAnchor="middle" style={{ fontWeight: 700 }}>{SAID[stage]}</text>
      </g>
    </svg>
  );
}

export default function Galvanometer() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.COIL_STAGES}>{(stage, progress, time) => <Film stage={stage} progress={progress} time={time} />}</HowItWorks>
    </>
  );
}
