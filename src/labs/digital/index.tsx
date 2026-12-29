import { lazy, Suspense } from "react";
import type { Experiment, Lab, LabExperiment, ViewTab } from "../../core/experiment";
import { CircuitDrawing } from "../../ui/bench/CircuitDrawing";
import { ExperimentContent, ExperimentView, WrittenManual } from "../../ui/LabView";
import { V2 } from "./circuits";
import dac from "./dac.json";
import discrete from "./discrete.json";

// DigitalJS is large, so it is only downloaded when a logic circuit is opened.
const LogicSetups = lazy(() => import("./LogicPanel").then((m) => ({ default: m.LogicSetups })));
const LogicDrawings = lazy(() => import("./LogicPanel").then((m) => ({ default: m.LogicDrawings })));
const DacCounter = lazy(() => import("./DacCounter").then((m) => ({ default: m.DacCounter })));

const discreteCircuits = discrete as unknown as Experiment; // checked by tests
const ladders = dac as unknown as Experiment;

export const id = "digital";
export const title = "Lab V: digital circuits";
export const experiments: LabExperiment[] = [
  { id: "V-1", title: discrete.title, objective: discrete.objective },
  { id: "V-2", title: "V-2: NAND gates and flip-flops", objective: "Try the logic of the 7400 and 7474 circuits." },
  { id: "V-3", title: "V-3: 4-bit digital to analog converter", objective: dac.objective },
  {
    id: "V-1-slow",
    title: "V-1: Astable with 470 µF and 150 µF",
    coming: "The simulated periods are irregular, and there is no calculation or board reading to check them against.",
  },
  {
    id: "V-2-timing",
    title: "V-2: Schmitt trigger and astable with gates, 74121/74122 and 555 circuits",
    coming: "They depend on the chips' voltage thresholds and timing. There are no 7400, 4011, 74122 or 555 " +
      "models for ngspice here, and DigitalJS has no voltages or capacitors.",
  },
];

export const View = ({ selected, tab = "manual" }: { selected?: string; tab?: ViewTab }) => {
  const experiment = experiments.find((e) => e.id === selected) ?? experiments[0];
  if (experiment.coming) return <p>There is nothing to open yet.</p>;
  if (experiment.id === "V-1") return <ExperimentContent lab={id} experiment={discreteCircuits} tab={tab} />;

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
