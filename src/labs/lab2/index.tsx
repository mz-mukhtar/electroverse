import type { Experiment, Lab, ViewTab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import basic from "./basic-measurements.json";
import biasing from "./biasing.json";
import diodes from "./diode-characteristics.json";
import response from "./frequency-response.json";
import hparameters from "./h-parameters.json";
import supply from "./power-supply.json";
import transistors from "./transistor-characteristics.json";

export const id = "lab2";
export const title = "Lab II: devices and amplifiers";
export const experiments = [
  basic, diodes, supply, transistors, biasing, hparameters, response,
] as unknown as Experiment[]; // checked by tests
export const View = ({ selected, tab }: { selected?: string; tab?: ViewTab }) => (
  <LabView lab={id} experiments={experiments} selected={selected} tab={tab} />
);

export default { id, title, experiments, View } satisfies Lab;
