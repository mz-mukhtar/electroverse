import type { Experiment, Lab } from "../../core/experiment";
import { LabView } from "../../ui/LabView";
import dc from "./dc-measurements.json";
import kirchhoff from "./kirchhoff-thevenin.json";
import oscilloscope from "./oscilloscope.json";
import waveforms from "./periodic-waveforms.json";
import transients from "./rc-rl-transients.json";
import resonance from "./resonance.json";
import bridge from "./wheatstone-bridge.json";

export const id = "lab1";
export const title = "Lab I: circuits and measurements";
export const experiments = [
  dc, kirchhoff, bridge, oscilloscope, transients, resonance, waveforms,
] as unknown as Experiment[] // checked by tests;
export const View = ({ selected }: { selected?: string }) => (
  <LabView experiments={experiments} selected={selected} />
);

export default { id, title, experiments, View } satisfies Lab;
