import { useState } from "react";
import { terminalKey, type SimulationResult } from "../../core/circuit";
import type { Experiment } from "../../core/experiment";
import { simulate } from "../../core/simulate";
import data from "./voltage-divider.json";

export const experiment = data as Experiment;

export function View() {
  const [result, setResult] = useState<SimulationResult>();
  const [error, setError] = useState<string>();
  const [running, setRunning] = useState(false);

  async function run() {
    setRunning(true);
    setError(undefined);
    setResult(undefined);
    try {
      setResult(await simulate(experiment.circuit));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  return (
    <section>
      <h2>{experiment.title}</h2>
      <p>{experiment.objective}</p>
      <button onClick={run} disabled={running}>
        {running ? "Running…" : "Run simulation"}
      </button>
      {error && <p role="alert">{error}</p>}
      {result &&
        experiment.probes.map((probe) => (
          <p key={probe.label}>
            {probe.label}: <output>{result.terminals[terminalKey(probe.at)].toFixed(3)} V</output>
          </p>
        ))}
    </section>
  );
}
