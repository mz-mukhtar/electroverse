import { useState } from "react";
import type { Expected, Experiment, Setup } from "../core/experiment";
import { PARTS } from "../core/parts";
import { format } from "../core/units";
import { Bench } from "./bench/Bench";

function ExpectedTable({ setup }: { setup: Setup }) {
  if (!setup.expected.length) return null;
  const setting = ({ set = {}, analysis, measure, adjust }: Expected) => {
    const values = Object.entries(set).map(([id, value]) => {
      const part = setup.circuit.parts.find((p) => p.id === id);
      if (typeof value === "string") return `${id} = ${value}`;
      return `${id} = ${format(value, part ? PARTS[part.type].fields[0].unit : "")}`;
    });
    if (measure.at !== undefined) {
      const sweep = (analysis ?? setup.circuit.analysis).type === "ac";
      values.push(sweep ? `f = ${format(measure.at, "Hz")}` : `t = ${format(measure.at, "s")}`);
    }
    if (adjust) {
      const [letter, unit] = adjust.until.quantity === "current" ? ["I", "A"] : ["V", "V"];
      values.push(`vary ${adjust.part} until ${letter}(${adjust.until.part}) = ${format(adjust.until.value, unit)}`);
    }
    return values.join(", ");
  };
  return (
    <table>
      <caption>Expected readings (calculated)</caption>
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

export function ExperimentView({ experiment }: { experiment: Experiment }) {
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

export function LabView({ experiments, selected }: { experiments: Experiment[]; selected?: string }) {
  const experiment = experiments.find((e) => e.id === selected) ?? experiments[0];
  return (
    <section>
      {experiment.coming && (
        <p className="error">Preview of an experiment that is not ready: {experiment.coming}</p>
      )}
      {experiment.note && (
        <p className="note" role="note"><strong>Note:</strong> {experiment.note}</p>
      )}
      <ExperimentView key={experiment.id} experiment={experiment} />
    </section>
  );
}
