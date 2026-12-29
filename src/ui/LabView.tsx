import { useState } from "react";
import type { Expected, Experiment, Setup } from "../core/experiment";
import { PARTS } from "../core/parts";
import { format } from "../core/units";
import { Bench } from "./bench/Bench";

function ExpectedTable({ setup }: { setup: Setup }) {
  if (!setup.expected.length) return null;
  const setting = ({ set = {}, analysis, measure }: Expected) => {
    const values = Object.entries(set).map(([id, value]) => {
      const part = setup.circuit.parts.find((p) => p.id === id);
      return `${id} = ${format(value, part ? PARTS[part.type].fields[0].unit : "")}`;
    });
    if (measure.at !== undefined) {
      const sweep = (analysis ?? setup.circuit.analysis).type === "ac";
      values.push(sweep ? `f = ${format(measure.at, "Hz")}` : `t = ${format(measure.at, "s")}`);
    }
    return values.join(", ");
  };
  return (
    <table>
      <caption>Expected readings (hand calculations)</caption>
      <thead>
        <tr><th>Reading</th><th>Setting</th><th>Expected</th></tr>
      </thead>
      <tbody>
        {setup.expected.map((e) => (
          <tr key={e.label + setting(e)}>
            <td>{e.label}</td>
            <td>{setting(e) || "as opened"}</td>
            <td>
              {format(e.value, e.unit ?? (e.measure.quantity === "voltage" ? "V" : "A"))}
              {e.mismatch && <small> — differs: {e.mismatch}</small>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ExperimentView({ experiment }: { experiment: Experiment }) {
  const [index, setIndex] = useState(0);
  const setup = experiment.setups[index];
  return (
    <>
      <h2>{experiment.title}</h2>
      <p>{experiment.objective} <small>({experiment.source})</small></p>
      {experiment.setups.length > 1 && (
        <nav>
          {experiment.setups.map((s, i) => (
            <button key={s.id} aria-pressed={i === index} onClick={() => setIndex(i)}>{s.title}</button>
          ))}
        </nav>
      )}
      <ol>{setup.steps.map((step) => <li key={step}>{step}</li>)}</ol>
      <Bench key={`${experiment.id}/${setup.id}`} setup={setup} />
      <ExpectedTable setup={setup} />
    </>
  );
}

export function LabView({ experiments }: { experiments: Experiment[] }) {
  const [id, setId] = useState(experiments[0].id);
  const experiment = experiments.find((e) => e.id === id) ?? experiments[0];
  return (
    <section>
      {experiments.length > 1 && (
        <label>
          Experiment{" "}
          <select value={experiment.id} onChange={(e) => setId(e.target.value)}>
            {experiments.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </label>
      )}
      <ExperimentView key={experiment.id} experiment={experiment} />
    </section>
  );
}
