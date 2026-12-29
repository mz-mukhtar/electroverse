import type { Experiment, Lab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import basic from "./basic-measurements.json";

export const id = "lab2";
export const title = "Lab II: devices and amplifiers";
export const experiments = [basic] as unknown as Experiment[]; // checked by tests
export const View = () => <LabView experiments={experiments} />;

export default { id, title, experiments, View } satisfies Lab;
