import type { Lab, ViewTab } from "../../core/experiment";
import "../../ui/bench/bench.css";
import { Manual } from "../../ui/experiment/Manual";
import { hrefOf } from "../../ui/links";
import { WiringBoard } from "./Board";
import { TASKS } from "./tasks";

export const id = "wiring";
export const title = "Workshop I: lamp wiring";
export const experiments = TASKS;

const SAFETY = "Lamp states come from checking which terminals are connected; no voltages are simulated. " +
  "Real mains wiring is dangerous: never work on a live circuit.";

export const View = ({ selected, tab = "manual" }: { selected?: string; tab?: ViewTab }) => {
  const task = TASKS.find((t) => t.id === selected) ?? TASKS[0];
  if (tab === "manual")
    return (
      <Manual aim={task.objective} source="Workshop practice I" about={SAFETY} sections={[{ steps: task.steps }]}
              start={hrefOf(id, task.id, "experiment")} />
    );
  return <WiringBoard key={task.id} task={task} />;
};

export default { id, title, experiments, View } satisfies Lab;
