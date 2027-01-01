import type { Lab, ViewTab } from "../../core/experiment";
import { WrittenManual } from "../../ui/LabView";
import { freshState } from "./bench";
import { drawnOf, MachineBench, type BenchViews } from "./Bench";
import { DC_EXPERIMENTS } from "./dcBench";
import { DcDiagram } from "./dcDiagrams";
import type { Experiment } from "./experiment";
import "./machines.css";
import { InductionDiagram, Rotor, TorqueSlip } from "./inductionDiagrams";
import { MOTORS } from "./inductionBench";
import { MODEL_NOTE, TRANSFORMER } from "./ratings";
import { TRANSFORMERS } from "./transformerBench";
import { CoreShapes, TransformerDiagram } from "./transformerDiagrams";

export const id = "machines";
export const title = "Electrical Machines";

const TRANSFORMER_VIEWS: BenchViews = {
  Diagram: TransformerDiagram,
  Extra: ({ part, experiment, values, options, powered }) =>
    experiment === "machines-1" && part === "oc"
      ? <CoreShapes volts={powered ? (options.side === "hv" ? values.vh : values.vl) : 0} rated={options.side === "hv" ? TRANSFORMER.v1 : TRANSFORMER.v2} />
      : null,
};

const MOTOR_VIEWS: BenchViews = {
  Diagram: InductionDiagram,
  Extra: ({ experiment, values, rows, powered }) =>
    experiment === "machines-5" ? <TorqueSlip v={powered ? values.v : 0} rext={values.rext} slip={powered ? values.slip : undefined} rows={rows} />
      : experiment === "machines-7" ? <Rotor />
      : null,
};

const DC_VIEWS: BenchViews = { Diagram: DcDiagram };

/** Every experiment with what draws it, in order. */
export const BENCHES: { experiment: Experiment; views: BenchViews }[] = [
  ...TRANSFORMERS.map((experiment) => ({ experiment, views: TRANSFORMER_VIEWS })),
  ...MOTORS.map((experiment) => ({ experiment, views: MOTOR_VIEWS })),
  ...DC_EXPERIMENTS.map((experiment) => ({ experiment, views: DC_VIEWS })),
];

export const experiments = BENCHES.map(({ experiment: { id, title, objective } }) => ({ id, title, objective }));

export const View = ({ selected, tab = "manual" }: { selected?: string; tab?: ViewTab }) => {
  const { experiment, views } = BENCHES.find((b) => b.experiment.id === selected) ?? BENCHES[0];
  if (tab === "experiment") return <MachineBench key={experiment.id} experiment={experiment} {...views} />;
  const first = experiment.parts[0];
  const state = freshState(experiment.parts, 0).parts[first.id];
  return (
    <WrittenManual
      lab={id}
      id={experiment.id}
      note={<p className="note" role="note">{MODEL_NOTE}</p>}
      circuit={<views.Diagram key={experiment.id} experiment={experiment.id} {...drawnOf(first, state, false)} />}
    />
  );
};

export default { id, title, experiments, View } satisfies Lab;
