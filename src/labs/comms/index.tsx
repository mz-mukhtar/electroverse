import { useState } from "react";
import type { Lab, LabExperiment } from "../../core/experiment";
import { DEFAULTS, problem, simulateBpsk, type Point, type Settings } from "./bpsk";
import "./comms.css";
import { BerPlot, Constellation, short } from "./Plots";

export const id = "comms";
export const title = "Communications";
export const experiments: LabExperiment[] = [
  { id: "comms-bpsk", title: "BPSK bit error rate", objective: "Compare the simulated bit error rate of BPSK with theory." },
];

const FIELDS: [keyof Settings, string][] = [
  ["bits", "Bits per point"], ["from", "Eb/N0 from (dB)"], ["to", "Eb/N0 to (dB)"], ["step", "Step (dB)"], ["seed", "Random seed"],
];

export const View = () => {
  const [text, setText] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, String(DEFAULTS[k])])));
  const [points, setPoints] = useState<Point[]>();
  const [shown, setShown] = useState(0);
  const [error, setError] = useState<string>();
  const [running, setRunning] = useState(false);

  function run() {
    const settings = Object.fromEntries(FIELDS.map(([k]) => [k, Number(text[k].trim() || NaN)])) as unknown as Settings;
    const wrong = problem(settings);
    setError(wrong);
    setPoints(undefined);
    if (wrong) return;
    setRunning(true);
    // Let the button repaint before the work starts.
    setTimeout(() => {
      const result = simulateBpsk(settings);
      setPoints(result);
      setShown(Math.floor(result.length / 2));
      setRunning(false);
    }, 30);
  }

  return (
    <section>
      <h2>BPSK bit error rate</h2>
      <p>Send random bits through a noisy channel and compare the errors with theory, 0.5 erfc(√(Eb/N0)).</p>
      <p><small>Computed in your browser in TypeScript, not by ngspice. The same seed gives the same result.</small></p>
      <form className="comms-form" onSubmit={(e) => { e.preventDefault(); run(); }}>
        {FIELDS.map(([key, label]) => (
          <label key={key}>
            {label}
            <input inputMode="decimal" value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} />
          </label>
        ))}
        <button type="submit" disabled={running}>{running ? "Running…" : "Run"}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {points && (
        <>
          <BerPlot points={points} />
          <label>
            Constellation at{" "}
            <select value={shown} onChange={(e) => setShown(Number(e.target.value))}>
              {points.map((p, i) => <option key={p.ebn0Db} value={i}>{p.ebn0Db} dB</option>)}
            </select>
          </label>
          <Constellation point={points[shown]} />
          <table>
            <caption>Results</caption>
            <thead>
              <tr><th>Eb/N0 (dB)</th><th>Errors</th><th>Simulated BER</th><th>95% interval</th><th>Theory</th></tr>
            </thead>
            <tbody>
              {points.map((p) => (
                <tr key={p.ebn0Db}>
                  <td>{p.ebn0Db}</td>
                  <td>{p.errors}</td>
                  <td>{short(p.ber)}</td>
                  <td>{short(p.low)} to {short(p.high)}</td>
                  <td>{short(p.theory)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </section>
  );
};

export default { id, title, experiments, View } satisfies Lab;
