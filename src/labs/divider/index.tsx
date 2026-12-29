import type { Experiment, Lab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import data from "./voltage-divider.json";

export const id = "divider";
export const title = "Voltage divider";
export const experiments = [data as unknown as Experiment];
export const View = () => <LabView experiments={experiments} />;

export default { id, title, experiments, View } satisfies Lab;
