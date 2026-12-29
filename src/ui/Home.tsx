import { available, CATALOGUE } from "./catalogue";
import { DividerDemo } from "./DividerDemo";
import "./home.css";
import { LabList } from "./LabList";
import { hrefOf } from "./links";
import { Wire } from "./Wire";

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
        <Wire />
      </section>
      <section aria-label="Labs">
        <h2>Choose a lab</h2>
        <LabList />
      </section>
    </>
  );
}
