import type { Experiment, Lab, ViewTab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import data from "./voltage-divider.json";

export const id = "divider";
export const title = "Voltage divider";
export const experiments = [data as unknown as Experiment];
export const View = ({ selected, tab }: { selected?: string; tab?: ViewTab }) => (
  <LabView lab={id} experiments={experiments} selected={selected} tab={tab} />
);

export default { id, title, experiments, View } satisfies Lab;
