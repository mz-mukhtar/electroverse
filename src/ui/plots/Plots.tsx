import { useEffect, useState } from "react";
import type { AcResult, Part, TranResult } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { phasors, probesOf, samples, signalsOf, stats, type Signal } from "../../core/signals";
import { format } from "../../core/units";
import { Chart } from "./Chart";

interface Channels {
  parts: Part[];
  plot: Setup["plot"];
  /** Told what is on screen, for the printed report. */
  onShown?: (plot: NonNullable<Setup["plot"]>) => void;
  /** On paper: as `plot` says, with nothing to press. */
  still?: boolean;
}

function Picker({ label, value, signals, none, onChange }: {
  label: string; value: string; signals: Signal[]; none?: boolean; onChange: (name: string) => void;
}) {
  return (
    <label>
      {label}{" "}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {none && <option value="">off</option>}
        {signals.map((s) => <option key={s.name}>{s.name}</option>)}
      </select>
    </label>
  );
}

function download(name: string, header: string[], columns: number[][]) {
  const rows = columns[0].map((_, i) => columns.map((c) => c[i]).join(","));
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([[header.join(","), ...rows].join("\n")], { type: "text/csv" }));
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

/** Two channels against time, or one against the other (X-Y). */
export function Oscilloscope({ result, parts, plot, onShown, still }: { result: TranResult } & Channels) {
  const signals = signalsOf(parts, result);
  const initial = (name?: string) => signals.find((s) => s.name === name)?.name;
  const [ch1, setCh1] = useState(initial(plot?.ch1) ?? signals[0]?.name ?? "");
  const [ch2, setCh2] = useState(initial(plot?.ch2) ?? "");
  const [xy, setXy] = useState(plot?.mode === "xy");
  useEffect(() => onShown?.({ ch1, ch2: ch2 || undefined, mode: xy ? "xy" : "time" }), [ch1, ch2, xy, onShown]);

  const chosen = [ch1, ch2].flatMap((name) => signals.find((s) => s.name === name) ?? []);
  if (!chosen.length) return null;
  const traces = chosen.map((s) => ({ ...s, y: samples(s, result) }));
  const [first, second] = traces;
  // Volts and amperes never share an axis: they get a chart each.
  const groups = second && first.unit !== second.unit ? [[first], [second]] : [traces];

  return (
    <section className="scope" aria-label="Oscilloscope">
      {!still && <div className="toolbar">
        <Picker label={xy ? "X (CH1)" : "CH1"} value={ch1} signals={signals} onChange={setCh1} />
        <Picker label={xy ? "Y (CH2)" : "CH2"} value={ch2} signals={signals} none onChange={setCh2} />
        <label><input type="checkbox" checked={xy} disabled={!second} onChange={(e) => setXy(e.target.checked)} /> X-Y</label>
        <button onClick={() => download("waveform.csv", ["time_s", ...traces.map((t) => t.name)], [result.x, ...traces.map((t) => t.y)])}>
          Download CSV
        </button>
      </div>}
      {xy && second ? (
        <div className="xy">
          <Chart title={`${second.name} against ${first.name}`} path xUnit={first.unit} yUnit={second.unit}
                 xLabel={first.name} series={[{ name: second.name, x: first.y, y: second.y }]} />
        </div>
      ) : (
        groups.map((group) => (
          <Chart key={group.map((t) => t.name).join()} title={group.map((t) => t.name).join(" and ")}
                 xUnit="s" yUnit={group[0].unit} xLabel="time"
                 series={group.map((t) => ({ name: t.name, x: result.x, y: t.y }))} />
        ))
      )}
      <table>
        <caption>Measurements over the recording</caption>
        <thead><tr><th>Signal</th><th>Max</th><th>Min</th><th>Peak to peak</th><th>Mean</th><th>RMS</th></tr></thead>
        <tbody>
          {traces.map((t) => {
            const s = stats(result.x, t.y);
            return (
              <tr key={t.name}>
                <td>{t.name}</td>
                {[s.max, s.min, s.pp, s.mean, s.rms].map((v, i) => <td key={i}>{format(v, t.unit)}</td>)}
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

/** Gain and phase against frequency, relative to the swept source. */
export function FrequencyResponse({ result, parts, plot, source, onShown, still }: { result: AcResult; source: string } & Channels) {
  const signals = signalsOf(parts, result);
  const initial = (name?: string) => signals.find((s) => s.name === name)?.name;
  const [name, setName] = useState(initial(plot?.ch1) ?? signals[0]?.name ?? "");
  const signal = signals.find((s) => s.name === name) ?? signals[0];
  useEffect(() => onShown?.({ ch1: name }), [name, onShown]);
  const driver = parts.find((p) => p.id === source);
  if (!signal || !driver) return null;

  const input = phasors(probesOf(driver)[0], result);
  const ratio = phasors(signal, result).map((v, i) => {
    const size = input[i].re ** 2 + input[i].im ** 2;
    return { re: (v.re * input[i].re + v.im * input[i].im) / size, im: (v.im * input[i].re - v.re * input[i].im) / size };
  });
  const gain = ratio.map((r) => Math.hypot(r.re, r.im));
  const decibels = gain.map((g) => 20 * Math.log10(Math.max(g, 1e-12)));
  const phase = ratio.map((r) => (Math.atan2(r.im, r.re) * 180) / Math.PI);
  const top = gain.indexOf(gain.reduce((m, g) => Math.max(m, g), 0));
  const of = signal.unit === "V" ? "dB" : "dB(A/V)";

  return (
    <section className="scope" aria-label="Frequency response">
      {!still && <div className="toolbar">
        <Picker label="Output" value={signal.name} signals={signals} onChange={setName} />
        <span>relative to V({source})</span>
        <button onClick={() => download("response.csv", ["frequency_Hz", "gain", "gain_dB", "phase_deg"], [result.x, gain, decibels, phase])}>
          Download CSV
        </button>
      </div>}
      <Chart title={`Gain of ${signal.name} (${of})`} logX xUnit="Hz" yUnit={of} xLabel="frequency"
             series={[{ name: "gain", x: result.x, y: decibels }]}
             more={(i) => signal.unit === "V"
               ? `, ratio ${format(gain[i], "")}`
               : `, ${format(gain[i], "A")} per volt, V/I = ${format(1 / gain[i], "Ω")}`} />
      <Chart title={`Phase of ${signal.name}`} logX xUnit="Hz" yUnit="°" xLabel="frequency"
             series={[{ name: "phase", x: result.x, y: phase }]} />
      <p>
        Largest: {format(gain[top], signal.unit === "V" ? "" : "A/V")} at {format(result.x[top], "Hz")}
      </p>
    </section>
  );
}
