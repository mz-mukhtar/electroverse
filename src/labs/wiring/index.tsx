import type { Lab, ViewTab } from "../../core/experiment";
import "../../ui/bench/bench.css";
import { WrittenManual } from "../../ui/LabView";
import { WiringBoard, WiringDrawing } from "./Board";
import { TASKS } from "./tasks";

export const id = "wiring";
export const title = "Workshop I: lamp wiring";
export const experiments = TASKS;

export const View = ({ selected, tab = "manual" }: { selected?: string; tab?: ViewTab }) => {
  const task = TASKS.find((t) => t.id === selected) ?? TASKS[0];
  if (tab === "manual") return <WrittenManual lab={id} id={task.id} circuit={<WiringDrawing key={task.id} task={task} />} />;
  return <WiringBoard key={task.id} task={task} />;
};

export default { id, title, experiments, View } satisfies Lab;
