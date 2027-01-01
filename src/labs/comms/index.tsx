import { useState } from "react";
import type { Lab, LabExperiment, ViewTab } from "../../core/experiment";
import { Layout, SidePanel } from "../../ui/experiment/Layout";
import { Steps } from "../../ui/experiment/Steps";
import { WrittenManual } from "../../ui/LabView";
import { Heading, SheetButton, type Signed } from "../../ui/print/PrintReport";
import { DEFAULTS, problem, simulateBpsk, type Point, type Settings } from "./bpsk";
import "./comms.css";
import { BerPlot, Constellation, short } from "./Plots";

export const id = "comms";
export const title = "Communication Systems";
export const experiments: LabExperiment[] = [
  { id: "comms-bpsk", title: "BPSK bit error rate", objective: "Compare the simulated bit error rate of BPSK with theory." },
];

const FIELDS: [keyof Settings, string][] = [
  ["bits", "Bits per point"], ["from", "Eb/N0 from (dB)"], ["to", "Eb/N0 to (dB)"], ["step", "Step (dB)"], ["seed", "Random seed"],
];

const STEPS = [
  "Send random bits through a noisy channel and compare the errors with theory, 0.5 erfc(√(Eb/N0)).",
  "Choose the number of bits, the range of Eb/N0 and a random seed, then run.",
  "Look at the constellation at a low and a high Eb/N0.",
  "Use more bits and see how the 95% intervals change.",
];

/** The chain the program follows; there is no circuit to draw. */
const Chain = () => (
  <figure className="drawing">
    <figcaption>The chain that is computed</figcaption>
    <ol className="chain">
      {["Random bits", "Symbols −1 or +1", "Add Gaussian noise", "Decide by the sign", "Count errors"].map((s) => <li key={s}>{s}</li>)}
    </ol>
  </figure>
);

export const View = ({ tab = "manual" }: { tab?: ViewTab }) =>
  tab === "manual" ? (
    <WrittenManual lab={id} id={experiments[0].id} circuit={<Chain />} />
  ) : (
    <Simulator />
  );

type Text = Record<keyof Settings, string>;

const Results = ({ points }: { points: Point[] }) => (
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
);

/** The report: the settings, and the plots only of a run made with them. */
export function CommsReport({ text, run, shown, student, date }: Signed & {
  text: Text; run?: { text: Text; points: Point[] }; shown: number;
}) {
  const stale = run && FIELDS.some(([key]) => run.text[key].trim() !== text[key].trim());
  return (
    <>
      <Heading title={experiments[0].title} which={title} student={student} date={date} />
      <section>
        <h2>Settings</h2>
        <table>
          <tbody>{FIELDS.map(([key, label]) => <tr key={key}><th>{label}</th><td>{text[key]}</td></tr>)}</tbody>
        </table>
      </section>
      <section>
        <h2>Results</h2>
        {!run ? <p className="missing">The simulation has not been run, so there are no results.</p>
          : stale ? <p className="missing">The settings have been changed since the last run, so its results are not printed. Run it again for new ones.</p>
          : (
            <>
              <BerPlot points={run.points} />
              <Results points={run.points} />
              <Constellation point={run.points[shown]} />
            </>
          )}
      </section>
      <p className="small">Made with ElectroVerse. The bits and noise are computed in the browser in TypeScript; nothing was measured on hardware.</p>
    </>
  );
}

function Simulator() {
  const [text, setText] = useState(() => Object.fromEntries(FIELDS.map(([k]) => [k, String(DEFAULTS[k])])) as Text);
  // The last run, with the settings it was made with.
  const [last, setLast] = useState<{ text: Text; points: Point[] }>();
  const points = last?.points;
  const [shown, setShown] = useState(0);
  const [error, setError] = useState<string>();
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState("steps");

  function run() {
    const settings = Object.fromEntries(FIELDS.map(([k]) => [k, Number(text[k].trim() || NaN)])) as unknown as Settings;
    const wrong = problem(settings);
    setError(wrong);
    setLast(undefined);
    if (wrong) return;
    setRunning(true);
    // Let the button repaint before the work starts.
    setTimeout(() => {
      const result = simulateBpsk(settings);
      setLast({ text, points: result });
      setShown(Math.floor(result.length / 2));
      setTab("readings");
      setRunning(false);
    }, 30);
  }

  const settings = (
    <form id="bpsk" className="settings" onSubmit={(e) => { e.preventDefault(); run(); }}>
      {FIELDS.map(([key, label]) => (
        <label key={key}>
          {label}{" "}
          <input inputMode="decimal" value={text[key]} onChange={(e) => setText({ ...text, [key]: e.target.value })} />
        </label>
      ))}
      {points && (
        <label>
          Constellation at{" "}
          <select value={shown} onChange={(e) => setShown(Number(e.target.value))}>
            {points.map((p, i) => <option key={p.ebn0Db} value={i}>{p.ebn0Db} dB</option>)}
          </select>
        </label>
      )}
    </form>
  );

  const results = (
    <>
      {points ? <Results points={points} /> : <p>Results appear after your first run.</p>}
      <SheetButton disabled={running} sheet={(signed) => <CommsReport text={text} run={last} shown={shown} {...signed} />} />
    </>
  );

  return (
    <Layout
      main="Error rate"
      actions={
        <button className="run" data-tour="run" type="submit" form="bpsk" disabled={running}>{running ? "Running…" : "Run"}</button>
      }
      views={points ? [{ id: "constellation", label: "Constellation", content: <Constellation point={points[shown]} /> }] : []}
      circuit={
        <div className="plot">
          {error && <p className="error" role="alert">{error}</p>}
          {points ? <BerPlot points={points} /> : <p>Press Run to plot the bit error rate.</p>}
        </div>
      }
      panel={
        <SidePanel
          chosen={tab}
          onChoose={setTab}
          settings={settings}
          tabs={[
            { id: "steps", label: "Steps", content: <Steps steps={STEPS} /> },
            { id: "readings", label: "Readings", content: results },
          ]}
        />
      }
    />
  );
}

export default { id, title, experiments, View } satisfies Lab;
