import { LabCards } from "./LabCards";
import { hrefOf } from "./links";

const STEPS = [
  ["Read", "Read the aim and the steps of the experiment."],
  ["Predict", "Before you run it, work out what you expect each meter to read."],
  ["Experiment", "Wire the circuit, change its values and run the simulation."],
  ["Check", "Compare with the expected readings, and find out why any differ."],
];

export function Home() {
  return (
    <>
      <h1>An electrical engineering laboratory in your browser</h1>
      <p>
        ElectroVerse lets you build circuits, run them and measure them without a bench. Its experiments follow the
        lab manuals of an electrical engineering course, for practice before or after the real laboratory.
      </p>
      <p><a className="button" href={hrefOf("divider", "voltage-divider")}>Open the voltage divider</a></p>
      <ol className="steps">
        {STEPS.map(([name, text]) => (
          <li key={name}><strong>{name}</strong><span>{text}</span></li>
        ))}
      </ol>
      <h2>Labs</h2>
      <LabCards />
    </>
  );
}
