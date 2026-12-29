import type { Experiment } from "../../core/experiment";
import { Bench } from "../../ui/bench/Bench";
import data from "./voltage-divider.json";

export const experiment = data as Experiment;

export function View() {
  return (
    <section>
      <h2>{experiment.title}</h2>
      <p>{experiment.objective}</p>
      <Bench experiment={experiment} />
    </section>
  );
}
