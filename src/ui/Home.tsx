import { available, CATALOGUE } from "./catalogue";
import { DividerDemo } from "./DividerDemo";
import "./home.css";
import { LabList } from "./LabList";
import { Wire } from "./Wire";

export function Home() {
  const count = CATALOGUE.reduce((sum, group) => sum + available(group).length, 0);
  return (
    <>
      <section className="hero">
        <div className="pitch" data-tour="home">
          <h1>Wire it, run it, and see why it reads that way.</h1>
          <p>
            ElectroVerse is an electrical engineering lab in your browser. With its {count} experiments you can
            practise before the real bench, or check your work after it.
          </p>
          <div className="actions">
            <a className="button" href="#/components">Meet the components</a>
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
      <section aria-label="Gallery">
        <h2>See what others have built</h2>
        <p>
          Students can publish the circuits they make. Read about one, run it, or copy it and change it:{" "}
          <a className="more" href="#/gallery">open the gallery</a>. Or start from an empty board in the <a href="#/open">open lab</a>.
        </p>
      </section>
    </>
  );
}
