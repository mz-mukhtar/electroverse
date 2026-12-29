import { useState } from "react";
import type { Experiment, Setup } from "../core/experiment";
import { format } from "../core/units";
import { Bench } from "./bench/Bench";

function ExpectedTable({ setup }: { setup: Setup }) {
  const settings = (set: Record<string, number> = {}) =>
    Object.entries(set)
      .map(([id, value]) => {
        const source = setup.circuit.parts.find((p) => p.id === id)?.type === "vsource";
        return `${id} = ${format(value, source ? "V" : "Ω")}`;
      })
      .join(", ");
  return (
    <table>
      <caption>Expected readings (hand calculations)</caption>
      <thead>
        <tr><th>Reading</th><th>Setting</th><th>Expected</th></tr>
      </thead>
      <tbody>
        {setup.expected.map((e) => (
          <tr key={e.label + settings(e.set)}>
            <td>{e.label}</td>
            <td>{settings(e.set) || "as opened"}</td>
            <td>{format(e.value, e.measure.quantity === "voltage" ? "V" : "A")}</td>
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
