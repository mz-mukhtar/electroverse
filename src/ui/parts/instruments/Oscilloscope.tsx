import { useState } from "react";
import * as core from "../../../core/instruments/oscilloscope";
import { WAVES } from "../../../core/instruments/waves";
import { format } from "../../../core/units";
import { Choice, Knob, StepKnob } from "./Knob";
import { HowItWorks, pathOf, reducedMotion, TryIt, useFrames } from "./Panel";

const DIV = 44; // screen units to a division
const { across, up } = core.DIVISIONS;
const X = (divisions: number) => divisions * DIV;
const Y = (divisions: number) => (up / 2 - divisions) * DIV;

export const Grid = ({ columns = across, rows = up, size = DIV }: { columns?: number; rows?: number; size?: number }) => (
  <>
    {Array.from({ length: columns + 1 }, (_, i) => (
      <line key={`x${i}`} className={i === columns / 2 ? "axis" : "grid"} x1={i * size} x2={i * size} y1="0" y2={rows * size} />
    ))}
    {Array.from({ length: rows + 1 }, (_, i) => (
      <line key={`y${i}`} className={i === rows / 2 ? "axis" : "grid"} y1={i * size} y2={i * size} x1="0" x2={columns * size} />
    ))}
  </>
);

function Screen({ scope }: { scope: core.Scope }) {
  const [drift, setDrift] = useState(0);
  const now = core.trace(scope, drift);
  const loose = scope.mode === "time" && !now.triggered;
  const still = reducedMotion();
  // An untriggered sweep starts anywhere in the cycle, so the trace slides past.
  useFrames(loose && !still, (seconds) => setDrift((d) => (d + 0.45 * seconds) % 1));
  // Without motion, several sweeps at once show the same thing.
  const traces = loose && still ? [0, 0.2, 0.45, 0.7].map((d) => core.trace(scope, d)) : [now];
  return (
    <svg className="crt" viewBox={`-6 -6 ${X(across) + 12} ${DIV * up + 12}`} role="img"
         aria-label={scope.mode === "xy" ? "Screen in X-Y mode" : loose ? "Screen: the trace drifts" : "Screen: a steady trace"}>
      <clipPath id="scope-screen"><rect width={X(across)} height={DIV * up} /></clipPath>
      <Grid />
      <g clipPath="url(#scope-screen)">
        {scope.mode === "xy" ? (
          <path className="trace" d={pathOf(core.lissajous(scope).map(([x, y]) => [X(x + across / 2), Y(y)]))} />
        ) : traces.map((t, i) => t.band ? (
          <rect key={i} className="band" x="0" width={X(across)} y={Y(t.band[1])} height={Math.max(2, Y(t.band[0]) - Y(t.band[1]))} />
        ) : (
          <path key={i} className="trace" d={pathOf(t.points.map(([x, y]) => [X(x), Y(y)]))} opacity={traces.length > 1 ? 0.5 : 1} />
        ))}
        {scope.mode === "time" && scope.coupling !== "GND" && (
          <path className="mark" d="M0 -6L10 0L0 6Z" transform={`translate(0 ${Y(scope.level / scope.voltsPerDiv + scope.position)})`} />
        )}
      </g>
      <text x="6" y={DIV * up - 8}>{format(scope.voltsPerDiv, "V")}/div</text>
      <text x={X(across) - 6} y={DIV * up - 8} textAnchor="end">
        {scope.mode === "xy" ? "X-Y" : `${format(scope.timePerDiv, "s")}/div`}
      </text>
      {loose && <text x={X(across) - 6} y="18" textAnchor="end">Not triggered</text>}
    </svg>
  );
}

function Readout({ scope }: { scope: core.Scope }) {
  const m = core.measurements(scope);
  const rows = [
    ["Peak to peak", format(m.vpp, "V")], ["Mean", format(m.mean, "V")], ["RMS", format(m.rms, "V")],
    ["Frequency", format(m.frequency, "Hz")], ["Period", format(m.period, "s")],
  ];
  return (
    <>
      <dl className="readout">
        {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
      </dl>
      {scope.probe === 10 && <p className="off-note">The screen shows a tenth of the signal. These values are multiplied back by ten.</p>}
      {m.offScreen && <p className="off-note">Part of the trace is off the screen, so on a real one you could not read this height.</p>}
    </>
  );
}

function Panel() {
  const [scope, setScope] = useState(core.START);
  const [measured, setMeasured] = useState(false);
  const set = (change: Partial<core.Scope>) => setScope((s) => ({ ...s, ...change }));
  const xy = scope.mode === "xy";
  const levelStep = 0.05;
  return (
    <TryIt tasks={core.TASKS} state={scope} fault={scope.clip === "supply" ? core.FAULT : undefined} onReset={() => set({ clip: "ground" })}>
      <div className="scope-front">
        <div>
          <Screen scope={scope} />
          <div className="below">
            <Choice label="Display" value={scope.mode} options={[["time", "Volts–time"], ["xy", "X-Y"]]} onChange={(mode) => set({ mode })} />
            <Choice label="Probe's ground clip on" value={scope.clip} options={[["ground", "Circuit ground"], ["supply", "+ supply"]]}
                    onChange={(clip) => set({ clip })} />
            {!xy && <button type="button" onClick={() => setMeasured(!measured)}>{measured ? "Hide" : "Show"} measurements</button>}
          </div>
          {measured && !xy && <Readout scope={scope} />}
        </div>
        <div>
          <div className="group">
            <h3>{xy ? "Inputs: two sines" : "Input signal"}</h3>
            <div className="controls">
              {xy ? (
                <>
                  <StepKnob label="Y frequency" values={core.RATIOS} value={scope.ratio} onChange={(ratio) => set({ ratio })}
                            text={(r) => format(r * core.X_FREQUENCY, "Hz")} />
                  <Knob label="Y phase" min={0} max={180} step={5} value={scope.phase} text={`${scope.phase}°`} onChange={(phase) => set({ phase })} />
                </>
              ) : (
                <>
                  <StepKnob label="Frequency" values={core.FREQUENCIES} value={scope.frequency} text={(f) => format(f, "Hz")}
                            onChange={(frequency) => set({ frequency })} />
                  <Knob label="Offset" min={-5} max={5} step={0.1} value={scope.offset} text={format(scope.offset, "V")} onChange={(offset) => set({ offset })} />
                </>
              )}
              <Knob label="Amplitude" min={0.2} max={20} step={0.2} value={scope.vpp} text={`${format(scope.vpp, "V")}pp`} onChange={(vpp) => set({ vpp })} />
              {!xy && <Choice label="Wave" value={scope.wave} options={WAVES.map((w) => [w, w[0].toUpperCase() + w.slice(1)] as const)}
                              onChange={(wave) => set({ wave })} />}
              {xy && <p className="illustration">X is {format(core.X_FREQUENCY, "Hz")}.</p>}
            </div>
          </div>
          <div className="group">
            <h3>Vertical</h3>
            <div className="controls">
              <StepKnob label="Volts/div" values={core.VOLTS_PER_DIV} value={scope.voltsPerDiv} text={(v) => format(v, "V")}
                        onChange={(voltsPerDiv) => set({ voltsPerDiv })} />
              <Knob label="Position" min={-4} max={4} step={0.1} value={scope.position} text={`${scope.position} div`} onChange={(position) => set({ position })} />
              <div className="controls">
                <Choice label="Coupling" value={scope.coupling} options={[["DC", "DC"], ["AC", "AC"], ["GND", "GND"]]} onChange={(coupling) => set({ coupling })} />
                <Choice label="Probe" value={scope.probe} options={[[1, "×1"], [10, "×10"]]} onChange={(probe) => set({ probe })} />
              </div>
            </div>
          </div>
          <div className="group" inert={xy} style={xy ? { opacity: 0.45 } : undefined}>
            <h3>Horizontal and trigger</h3>
            <div className="controls">
              <StepKnob label="Time/div" values={core.TIME_PER_DIV} value={scope.timePerDiv} text={(t) => format(t, "s")}
                        onChange={(timePerDiv) => set({ timePerDiv })} />
              <Knob label="Trigger level" min={-10} max={10} step={levelStep} value={scope.level} text={format(scope.level, "V")} onChange={(level) => set({ level })} />
              <Choice label="Trigger slope" value={scope.slope} options={[["rising", "Rising"], ["falling", "Falling"]]} onChange={(slope) => set({ slope })} />
            </div>
          </div>
        </div>
      </div>
    </TryIt>
  );
}

/** The tube from the side, the plates' voltages and the screen from the front. */
function Tube({ stage, progress }: { stage: number; progress: number }) {
  const beam = core.crt(stage, progress);
  // The beam runs from the gun, bends between the vertical plates and meets the screen.
  const [gun, bend, screen, middle] = [92, 262, 520, 150];
  const land = middle - 62 * beam.vertical;
  const tip = gun + (screen - gun) * beam.reach;
  const front = { x: 610, y: 60, w: 220, h: 180 };
  const dot = [front.x + front.w * (0.5 + 0.45 * beam.horizontal), front.y + front.h * (0.5 - 0.45 * beam.vertical)] as const;
  const drawnPath = pathOf(Array.from({ length: 121 }, (_, i) => i / 120).filter((s) => s <= beam.drawn).map((s) =>
    [front.x + front.w * (0.05 + 0.9 * s), front.y + front.h * (0.5 - (stage >= 3 ? 0.45 * core.crtSignal(s) : 0))]));
  const lineTop = front.y + front.h * (0.5 - 0.45 * 0.8);
  const saw = (s: number) => [90 + 200 * s, 352 - 46 * (s % 1)] as const;
  const at = stage === 4 ? 1 : stage >= 2 ? beam.drawn : 0;
  return (
    <svg viewBox="0 0 860 380" role="img" aria-label="A cathode ray tube from the side, and its screen from the front">
      <path className="body" d="M60 112H350L500 40Q536 150 500 260L350 188H60Z" />
      <rect className="body" x="66" y="128" width="26" height="44" />
      <text x="60" y="214">Electron gun</text>
      <path className={`line ${stage === 1 || stage === 3 ? "hot" : ""}`} strokeWidth="6" d="M200 126H262M200 174H262" />
      <text x="176" y="102">Vertical plates</text>
      <path className={`line ${stage >= 2 ? "cool" : ""}`} d="M292 128V172H340V128Z" fill="none" strokeDasharray="5 4" />
      <text x="262" y="214">Horizontal plates</text>
      <text x="490" y="290" textAnchor="middle">Screen</text>
      {beam.on && (
        <>
          <path className="line beam" d={tip <= bend ? `M${gun} ${middle}H${tip}` : `M${gun} ${middle}H${bend}L${tip} ${middle + ((land - middle) * (tip - bend)) / (screen - bend)}`} />
          {beam.reach === 1 && <circle className="spot" cx={screen - 4} cy={land} r="6" />}
        </>
      )}
      <text x="90" y="292" className="soft">{stage >= 2 ? "Sawtooth on the horizontal plates" : "Horizontal plates: no voltage"}</text>
      <path className="line thin" d="M90 352H350" />
      {stage >= 2 && <path className="line cool" d="M90 352L290 306V352" />}
      {stage >= 2 && <circle className="dot-cool" cx={saw(at)[0]} cy={stage === 4 ? 306 + 46 * progress : saw(Math.min(at, 0.999))[1]} r="6" />}
      <rect className="glass" x={front.x} y={front.y} width={front.w} height={front.h} rx="6" />
      <text x={front.x + front.w / 2} y={front.y - 14} textAnchor="middle">What you see</text>
      {stage === 1 && <path className="glow" d={`M${front.x + front.w / 2} ${lineTop}V${2 * front.y + front.h - lineTop}`} opacity="0.35" />}
      {stage >= 2 && <path className="glow" d={drawnPath} opacity={stage === 4 ? 0.6 : 1} />}
      {beam.on && beam.reach === 1 && <circle className="spot" cx={dot[0]} cy={dot[1]} r="6" />}
      {!beam.on && <path className="line thin" strokeDasharray="4 5" d={`M${front.x + front.w * 0.95} ${dot[1]}H${dot[0]}`} />}
    </svg>
  );
}

export default function Oscilloscope() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.CRT_STAGES}>{(stage, progress) => <Tube stage={stage} progress={progress} />}</HowItWorks>
    </>
  );
}
