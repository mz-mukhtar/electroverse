import type { Experiment, Lab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import data from "./voltage-divider.json";

export const id = "divider";
export const title = "Voltage divider";
export const experiments = [data as unknown as Experiment];
export const View = ({ selected }: { selected?: string }) => (
  <LabView experiments={experiments} selected={selected} />
);

export default { id, title, experiments, View } satisfies Lab;
