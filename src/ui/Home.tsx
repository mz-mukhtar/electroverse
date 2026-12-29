import { available, CATALOGUE } from "./catalogue";
import { DividerDemo } from "./DividerDemo";
import "./home.css";
import { LabList } from "./LabList";
import { hrefOf } from "./links";

const STEPS = [
  ["Read", "The aim, the theory and the steps, on the Manual tab."],
  ["Predict", "Work out what each meter should show before you run it."],
  ["Experiment", "Wire the circuit, change its values and run the simulation."],
  ["Check", "Compare with your prediction and find out why they differ."],
];

export function Home() {
  const count = CATALOGUE.reduce((sum, group) => sum + available(group).length, 0);
  return (
    <>
      <section className="hero">
        <div className="pitch">
          <h1>Wire it, run it, and see why it reads that way.</h1>
          <p>
            ElectroVerse is an electrical engineering lab in your browser. Its {count} experiments follow the course
            lab manuals, so you can practise before the real bench or check your work after it.
          </p>
          <div className="actions">
            <a className="button" href={hrefOf("divider", "voltage-divider", "experiment")}>Start your first experiment</a>
            <a className="more" href="#/labs">Browse all labs</a>
          </div>
        </div>
        <DividerDemo />
      </section>
      <section aria-label="How an experiment works">
        <h2>How an experiment works</h2>
        <ol className="wire">
          {STEPS.map(([name, text], i) => (
            <li key={name}>
              <span aria-hidden="true">{i + 1}</span>
              <h3>{name}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ol>
      </section>
      <section aria-label="Labs">
        <h2>Choose a lab</h2>
        <LabList />
      </section>
    </>
  );
}
