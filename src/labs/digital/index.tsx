import { lazy, Suspense } from "react";
import type { Experiment, Lab, LabExperiment, ViewTab } from "../../core/experiment";
import { CircuitDrawing } from "../../ui/bench/CircuitDrawing";
import { ExperimentContent, ExperimentView, WrittenManual } from "../../ui/LabView";
import { V2 } from "./circuits";
import dac from "./dac.json";
import discrete from "./discrete.json";
import timer from "./timer.json";

// DigitalJS is large, so it is only downloaded when a logic circuit is opened.
const LogicSetups = lazy(() => import("./LogicPanel").then((m) => ({ default: m.LogicSetups })));
const LogicDrawings = lazy(() => import("./LogicPanel").then((m) => ({ default: m.LogicDrawings })));
const DacCounter = lazy(() => import("./DacCounter").then((m) => ({ default: m.DacCounter })));

const discreteCircuits = discrete as unknown as Experiment; // checked by tests
const timers = timer as unknown as Experiment;
const ladders = dac as unknown as Experiment;

export const id = "digital";
export const title = "Digital Electronics";
export const experiments: LabExperiment[] = [
  { id: "V-1", title: discrete.title, objective: discrete.objective },
  { id: "V-2", title: "NAND gates and flip-flops", objective: "Try the logic of the 7400 and 7474 circuits." },
  { id: "V-2-timer", title: timer.title, objective: timer.objective },
  { id: "V-3", title: "4-bit digital to analog converter", objective: dac.objective },
  {
    id: "V-2-timing",
    title: "Schmitt trigger with NAND gates, and a 74122 one-shot",
    coming: "They depend on the chips' voltages and timing. There are no 7400 or 74122 models for ngspice here, and " +
      "DigitalJS has no voltages or capacitors.",
  },
];

export const View = ({ selected, tab = "manual" }: { selected?: string; tab?: ViewTab }) => {
  const experiment = experiments.find((e) => e.id === selected) ?? experiments[0];
  if (experiment.coming) return <p>There is nothing to open yet.</p>;
  if (experiment.id === "V-1") return <ExperimentContent lab={id} experiment={discreteCircuits} tab={tab} />;
  if (experiment.id === "V-2-timer") return <ExperimentContent lab={id} experiment={timers} tab={tab} />;

  if (experiment.id === "V-2")
    return tab === "manual" ? (
      <WrittenManual lab={id} id="V-2" circuit={
        <Suspense fallback={<p>Loading DigitalJS…</p>}><LogicDrawings setups={V2} /></Suspense>
      } />
    ) : (
      <Suspense fallback={<p>Loading DigitalJS…</p>}>
        <LogicSetups setups={V2} />
      </Suspense>
    );

  return tab === "manual" ? (
    <WrittenManual lab={id} id="V-3" circuit={ladders.setups.map((s) => <CircuitDrawing key={s.id} setup={s} />)} />
  ) : (
    <ExperimentView experiment={ladders} extra={{
      id: "counter",
      label: "Counter",
      content: (
        <Suspense fallback={<p>Loading DigitalJS…</p>}>
          <DacCounter ladders={ladders.setups} />
        </Suspense>
      ),
    }} />
  );
};

export default { id, title, experiments, View } satisfies Lab;
