import type { Experiment, Lab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import dc from "./dc-measurements.json";
import kirchhoff from "./kirchhoff-thevenin.json";
import bridge from "./wheatstone-bridge.json";

export const id = "lab1";
export const title = "Lab I: circuits and measurements";
export const experiments = [dc, kirchhoff, bridge] as unknown as Experiment[] // checked by tests;
export const View = () => <LabView experiments={experiments} />;

export default { id, title, experiments, View } satisfies Lab;
