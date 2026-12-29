import { useEffect, useRef, useState } from "react";
import * as core from "../../../core/instruments/functionGenerator";
import { along, dots, type Point } from "../../../core/instruments/path";
import { WAVES } from "../../../core/instruments/waves";
import { format } from "../../../core/units";
import { Choice, Knob } from "./Knob";
import { Grid } from "./Oscilloscope";
import { HowItWorks, pathOf, TryIt } from "./Panel";

const DIV = 44;
const CYCLES = 2;

function Screen({ gen }: { gen: core.Generator }) {
  const scale = core.voltsPerDiv(gen);
  const line = (open: boolean) => pathOf(Array.from({ length: 801 }, (_, i): [number, number] =>
    [(i / 800) * 10 * DIV, (4 - core.voltageAt(gen, (i / 800) * CYCLES, open) / scale) * DIV]));
  const loaded = typeof gen.load === "number";
  return (
    <svg className="crt" viewBox="-6 -6 452 364" role="img" aria-label="The output against time">
      <Grid size={DIV} />
      {loaded && <path className="trace ghost" d={line(true)} />}
      <path className="trace" d={line(false)} />
      <text x="6" y="344">{format(scale, "V")}/div</text>
      <text x="434" y="344" textAnchor="end">{format((CYCLES / core.frequency(gen)) / 10, "s")}/div</text>
      {loaded && <text x="434" y="16" textAnchor="end">Dashed: with no load</text>}
    </svg>
  );
}

/** Plays the output through the loudspeaker. Nothing is created, and nothing sounds, until the button is pressed. */
function Listen({ gen }: { gen: core.Generator }) {
  const [on, setOn] = useState(false);
  const sound = useRef<{ context: AudioContext; tone: OscillatorNode; level: GainNode } | undefined>(undefined);
  const hertz = core.frequency(gen);
  const heard = core.audible(hertz);

  useEffect(() => {
    const s = sound.current;
    if (!s) return;
    const now = s.context.currentTime;
    s.tone.type = gen.wave;
    if (heard) s.tone.frequency.setTargetAtTime(hertz, now, 0.01);
    // A short ramp, because a sudden change clicks.
    s.level.gain.setTargetAtTime(on ? core.loudness(gen) : 0, now, 0.02);
  }, [gen, on, hertz, heard]);
  useEffect(() => () => void sound.current?.context.close(), []);

  function press() {
    if (!sound.current) {
      const context = new AudioContext();
      const [tone, level] = [context.createOscillator(), context.createGain()];
      level.gain.value = 0;
      tone.connect(level).connect(context.destination);
      tone.start();
      sound.current = { context, tone, level };
    }
    void sound.current.context.resume();
    setOn(!on);
  }

  return (
    <div className="listen">
      <button type="button" aria-pressed={on} disabled={!heard && !on} onClick={press}>{on ? "Stop the sound" : "Listen"}</button>
      <span>{heard ? "" : "People hear about 20 Hz to 20 kHz."}</span>
    </div>
  );
}

function Panel() {
  const [gen, setGen] = useState(core.START);
  const set = (change: Partial<core.Generator>) => setGen((g) => ({ ...g, ...change }));
  const m = core.measurements(gen);
  const rows = [["Period", format(m.period, "s")], ["Peak", format(m.peak, "V")], ["Peak to peak", format(m.vpp, "V")], ["RMS", format(m.rms, "V")]];
  return (
    <TryIt tasks={core.TASKS} state={gen} fault={gen.load === "supply" ? core.FAULT : undefined} onReset={() => set({ load: "open" })}>
      <div className="scope-front">
        <div>
          <Screen gen={gen} />
          <dl className="readout four">
            {rows.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}
          </dl>
        </div>
        <div>
          <div className="group">
            <h3>Waveform</h3>
            <Choice label="Shape" value={gen.wave} options={WAVES.map((w) => [w, w[0].toUpperCase() + w.slice(1)] as const)} onChange={(wave) => set({ wave })} />
          </div>
          <div className="group">
            <h3>Frequency: {format(core.frequency(gen), "Hz")}</h3>
            <div className="controls">
              <Knob label="Dial" min={1} max={10} step={0.1} value={gen.dial} text={`${gen.dial}`} onChange={(dial) => set({ dial })} />
              <div className="listen-row"><Listen gen={gen} /></div>
            </div>
            <Choice label="Range" value={gen.range} options={core.RANGES} onChange={(range) => set({ range })} />
          </div>
          <div className="group">
            <h3>Output</h3>
            <div className="controls">
              <Knob label="Amplitude" min={0} max={20} step={0.1} value={gen.vpp} text={`${gen.vpp} Vpp`} onChange={(vpp) => set({ vpp })} />
              <Knob label="Offset" min={-10} max={10} step={0.1} value={gen.offset} text={format(gen.offset, "V")} onChange={(offset) => set({ offset })} />
            </div>
            <Choice label="Connected to the 50 Ω output" value={gen.load} options={core.LOADS} onChange={(load) => set({ load })} />
          </div>
        </div>
      </div>
      <p className="off-note gen-note" role="status">{core.note(gen)}</p>
    </TryIt>
  );
}

const CHARGE: Point[] = [[110, 48], [110, 190], [230, 190], [230, 240]];
const DRAIN: Point[] = [[230, 240], [230, 190], [110, 190], [110, 330]];
const TRACES = [["Triangle, on the capacitor", "triangle", 0], ["Square, from the comparator", "square", 1], ["Sine, after shaping", "sine", 3]] as const;

function Film({ stage, progress }: { stage: number; progress: number }) {
  const cycles = core.cyclesIn(stage, progress);
  const now = core.inside(cycles);
  const path = now.charging ? CHARGE : DRAIN;
  const past = Array.from({ length: 501 }, (_, i) => (i / 500) * progress);
  const height = 90 * ((now.triangle + 1) / 2);
  const source = (y: number, on: boolean, name: string) => (
    <g opacity={on ? 1 : 0.4}>
      <circle className={on ? "body hot" : "body"} cx="110" cy={y} r="24" />
      <path className={on ? "line hot" : "line"} d={`M110 ${y - 12}V${y + 12}M103 ${y + 4}L110 ${y + 12}L117 ${y + 4}`} />
      <text x="76" y={y + 5} textAnchor="end">{name}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 860 370" role="img" aria-label="A capacitor, a comparator and the three waves they make">
      <path className="line" d="M110 48V190M110 190V330M94 330H126M110 190H290M230 190V240M230 254V330M214 330H246M208 240H252M208 254H252" />
      <text x="110" y="38" textAnchor="middle">+</text>
      {dots(5, cycles * (stage === 4 ? 1.5 : 3)).map((d, i) => { const [x, y] = along(path, d); return <circle key={i} className="charge" cx={x} cy={y} r="5" />; })}
      {source(110, now.charging, "Charge")}
      {source(265, !now.charging, "Drain")}
      <text x="198" y="252" textAnchor="end">C</text>
      <rect className="body" x="266" y="236" width="18" height="94" /><rect className="level" x="268" y={328 - height} width="14" height={height} />
      <text className="soft" x="292" y="288">voltage</text>
      <path className={stage >= 1 ? "body cool" : "body"} d="M290 158V222L346 190Z" /><text x="318" y="146" textAnchor="middle">Comparator</text>
      <path className="line cool" strokeDasharray="5 6" opacity={stage >= 1 ? 1 : 0.25} d="M346 190H372V14H24V72H66M24 72V228H66" />
      {TRACES.map(([name, key, from], row) => (
        <g key={key} opacity={stage >= from ? 1 : 0.2}>
          <text x="430" y={30 + 118 * row}>{name}</text>
          <path className="line thin" d={`M430 ${84 + 118 * row}H840`} />
          {stage >= from && (
            <path className={key === "square" ? "line cool" : "line hot"}
                  d={pathOf(past.map((p) => [430 + 410 * p, 84 + 118 * row - 38 * core.inside(core.cyclesIn(stage, p))[key]]))} />
          )}
        </g>
      ))}
    </svg>
  );
}

export default function FunctionGenerator() {
  return (
    <>
      <Panel />
      <HowItWorks stages={core.GENERATOR_STAGES}>{(stage, progress) => <Film stage={stage} progress={progress} />}</HowItWorks>
    </>
  );
}
