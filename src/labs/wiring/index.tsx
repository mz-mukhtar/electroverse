import type { Lab } from "../../core/experiment";
import "../../ui/bench/bench.css";
import { WiringBoard } from "./Board";
import { TASKS } from "./tasks";

export const id = "wiring";
export const title = "Workshop I: lamp wiring";
export const experiments = TASKS;

export const View = ({ selected }: { selected?: string }) => {
  const task = TASKS.find((t) => t.id === selected) ?? TASKS[0];
  return (
    <section>
      <h2>{task.title}</h2>
      <p>{task.objective} <small>(Workshop practice I)</small></p>
      <ol>{task.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <p><small>Lamp states come from checking which terminals are connected; no voltages are simulated. Real mains wiring is dangerous: never work on a live circuit.</small></p>
      <WiringBoard key={task.id} task={task} />
    </section>
  );
};

export default { id, title, experiments, View } satisfies Lab;
