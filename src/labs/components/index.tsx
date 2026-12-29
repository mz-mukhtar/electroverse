import type { Experiment, Lab, ViewTab } from "../../core/experiment";
import { ExperimentView } from "../../ui/LabView";
import divider from "../divider/voltage-divider.json";
import data from "./try.json";

// The small circuits behind "Try it on the bench". Not a lab in the catalogue:
// each is reached from its component's page.
const circuits = data as unknown as Experiment; // checked by tests

export const id = "components";
export const title = "Components on the bench";

/** One experiment for each component that has a model; the resistor's is the voltage divider. */
export const experiments: Experiment[] = [
  { ...(divider as unknown as Experiment), id: "resistor" },
  ...circuits.setups.map((setup) => ({ ...circuits, id: setup.id, setups: [setup] })),
];

export const View = ({ selected }: { selected?: string; tab?: ViewTab }) => {
  const experiment = experiments.find((e) => e.id === selected) ?? experiments[0];
  return <ExperimentView key={experiment.id} experiment={experiment} build={false} />;
};

export default { id, title, experiments, View } satisfies Lab;
