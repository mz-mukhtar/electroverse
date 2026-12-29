import { useState } from "react";
import * as core from "../../../core/instruments/powerSupply";
import { format } from "../../../core/units";
import { Choice, Knob } from "./Knob";
import { HowItWorks, pathOf, TryIt } from "./Panel";

const Lamp = ({ x, y, name, on }: { x: number; y: number; name: string; on: boolean }) => (
  <g>
    <circle className={on ? "lamp on" : "lamp"} cx={x} cy={y} r="9" />
    <text x={x + 16} y={y + 5}>{name}</text>
  </g>
);

function Front({ supply }: { supply: core.Supply }) {
  const now = core.output(supply);
  const { load } = supply;
  const hot = now.warning !== undefined && load !== "short";
  return (
    <svg viewBox="0 0 560 300" role="img"
         aria-label={`Displays: ${now.volts.toFixed(2)} volts, ${now.amps.toFixed(3)} amperes. ${now.mode === "off" ? "Output off" : now.mode}`}>
      <rect className="case" x="6" y="6" width="330" height="288" rx="14" />
      <rect className="lcd" x="26" y="26" width="290" height="58" rx="6" />
      <rect className="lcd" x="26" y="94" width="290" height="58" rx="6" />
      <text className="digits" x="262" y="70" textAnchor="end">{supply.on ? now.volts.toFixed(2) : "--.--"}</text><text className="unit" x="282" y="70">V</text>
      <text className="digits" x="262" y="138" textAnchor="end">{supply.on ? now.amps.toFixed(3) : "-.---"}</text><text className="unit" x="282" y="138">A</text>
      <Lamp x={44} y={180} name="CV" on={now.mode === "CV"} />
      <Lamp x={124} y={180} name="CC" on={now.mode === "CC"} />
      <Lamp x={204} y={180} name="Output" on={supply.on} />
      <circle className="post minus" cx="120" cy="244" r="17" /><text x="120" y="280" textAnchor="middle">−</text>
      <circle className="post plus" cx="220" cy="244" r="17" /><text x="220" y="280" textAnchor="middle">+</text>
      {/* The load, wired to the terminals. */}
      <path className="wire hot" d={load === "open" ? "M220 244H400V230" : "M220 244C300 262 380 70 450 70V90"} />
      <path className="wire" d={load === "open" ? "M120 244C160 300 300 300 400 270" : "M120 244C170 320 450 310 450 230V210"} />
      {load === "short" && <path className="wire hot" d="M450 90V210" />}
      {typeof load === "number" && <rect className={hot ? "piece glowing" : "piece"} x="432" y="90" width="36" height="120" />}
      {hot && <path className="heat" d="M484 190q8 -14 0 -28t0 -28M502 190q8 -14 0 -28t0 -28" />}
      <text x={load === "open" ? 420 : 482} y={load === "open" ? 254 : 112}>{load === "open" ? "Nothing connected" : core.LOADS.find(([l]) => l === load)![1]}</text>
    </svg>
  );
}

function Panel() {
  const [supply, setSupply] = useState(core.START);
  const set = (change: Partial<core.Supply>) => setSupply((s) => ({ ...s, ...change }));
  const now = core.output(supply);
  return (
    <TryIt tasks={core.TASKS} state={supply} fault={core.burns(supply) ? core.FAULT : undefined} onReset={() => set({ on: false })}>
      <div className="split-front">
        <div className="wide-drawing panel-art" data-scroll><Front supply={supply} /></div>
        <div>
          <div className="group">
            <h3>Settings</h3>
            <div className="controls">
              <Knob label="Voltage" min={0} max={30} step={0.1} value={supply.volts} text={format(supply.volts, "V")} onChange={(volts) => set({ volts })} />
              <Knob label="Current limit" min={0} max={1} step={0.01} value={supply.limit} text={format(supply.limit, "A")} onChange={(limit) => set({ limit })} />
              <Choice label="Output" value={supply.on ? "on" : "off"} options={[["off", "Off"], ["on", "On"]]} onChange={(v) => set({ on: v === "on" })} />
            </div>
          </div>
          <div className="group">
            <h3>Load</h3>
            <Choice label="Connected to the terminals" value={supply.load} options={core.LOADS} onChange={(load) => set({ load })} />
          </div>
          <div className="group">
            <dl className="readout">
              <div><dt>Mode</dt><dd>{now.mode === "CV" ? "Constant voltage" : now.mode === "CC" ? "Constant current" : "Off"}</dd></div>
              <div><dt>Heat in the load</dt><dd>{format(now.watts, "W")}</dd></div>
            </dl>
            <p className="off-note" role="status" style={{ minHeight: "3.8rem" }}>{now.warning}</p>
          </div>
        </div>
      </div>
    </TryIt>
  );
}

const BLOCKS = ["Mains", "Transformer", "Bridge", "Capacitor", "Regulator", "Output"];

/** The symbol inside each block, in a 90 by 60 space. */
const SYMBOLS = [
  "M15 30q15 -34 30 0t30 0",
  "M25 8q14 7 0 15q14 7 0 15q14 7 0 15M41 8V53M49 8V53M65 8q-14 7 0 15q-14 7 0 15q-14 7 0 15",
  "M45 2L75 30L45 58L15 30ZM30 30H38M52 30H60M38 21V39L52 30ZM52 21V39",
  "M45 6V25M28 25H62M28 35H62M45 35V54",
  "M20 12H70V48H20ZM8 30H20M70 30H82M45 48V58",
  "M12 30H78M66 22L78 30L66 38",
];

function Film({ stage, time }: { stage: number; time: number }) {
  const wave = Array.from({ length: 401 }, (_, i): [number, number] =>
    [130 + 1.6 * i, 270 - 78 * core.waveAfter(stage, i / 133 + time * 0.35)]);
  return (
    <svg viewBox="0 0 860 370" role="img" aria-label="The stages of a power supply, and the voltage after one of them">
      {BLOCKS.map((name, i) => {
        const x = 20 + 140 * i;
        return (
          <g key={name} opacity={i <= stage ? 1 : 0.35}>
            {i > 0 && <path className="line" d={`M${x - 20} 66H${x}`} />}
            <rect className={i === stage ? "body now" : "body"} x={x} y="30" width="120" height="72" rx="6" />
            <path className={i === stage ? "line cool" : "line"} transform={`translate(${x + 15} 36)`} d={SYMBOLS[i]} />
            <text x={x + 60} y="126" textAnchor="middle" style={{ fontWeight: i === stage ? 700 : 400 }}>{name}</text>
          </g>
        );
      })}
      <text x="20" y="170">{["Voltage of the mains", "After the transformer", "After the bridge", "After the capacitor", "After the regulator", "At the output"][stage]}</text>
      <path className="line thin" d="M130 270H770" /><text className="soft" x="118" y="275" textAnchor="end">0 V</text>
      <path className="line hot" strokeWidth="3.5" d={pathOf(wave)} />
    </svg>
  );
}

export default function PowerSupply() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.SUPPLY_STAGES}>{(stage, _progress, time) => <Film stage={stage} time={time} />}</HowItWorks>
    </>
  );
}
