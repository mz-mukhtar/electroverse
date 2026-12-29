import type { Experiment, Lab, ViewTab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import differential from "./differential.json";
import feedback from "./feedback.json";
import lc from "./lc-oscillators.json";
import opamp from "./op-amp.json";
import pushpull from "./push-pull.json";
import rc from "./rc-oscillators.json";

export const id = "lab3";
export const title = "Lab III: amplifiers, op-amps and oscillators";
export const experiments = [
  pushpull, feedback, differential, opamp, rc, lc,
] as unknown as Experiment[]; // checked by tests
export const View = ({ selected, tab }: { selected?: string; tab?: ViewTab }) => (
  <LabView lab={id} experiments={experiments} selected={selected} tab={tab} />
);

export default { id, title, experiments, View } satisfies Lab;
