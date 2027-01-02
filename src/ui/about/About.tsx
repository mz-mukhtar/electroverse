import { useContext } from "react";
import { available, CATALOGUE } from "../catalogue";
import { hrefOf } from "../links";
import { ITEMS } from "../parts/list";
import { ExplainContext, StudyContext } from "../session";
import { Wire } from "../Wire";
import "./about.css";
import digitaljs from "./digitaljs.txt?raw";
import driverjs from "./driver.txt?raw";
import fonts from "./fonts.txt?raw";
import reactFlow from "./react-flow.txt?raw";

const SOFTWARE: { name: string; url: string; use: string; licence: string; text?: string }[] = [
  {
    name: "ngspice", url: "https://ngspice.sourceforge.io/", use: "the circuit simulator, on the server",
    licence: "Mostly 3-clause BSD (copyright the Regents of the University of California and others), with some parts " +
      "under the LGPL-2, GPL-2+ and other licences; the full list is in the server image at /usr/share/doc/ngspice/copyright",
  },
  { name: "React Flow", url: "https://reactflow.dev/", use: "the circuit bench and wiring boards", licence: "MIT licence", text: reactFlow },
  { name: "DigitalJS", url: "https://github.com/tilk/digitaljs", use: "the logic simulator and gate drawings", licence: "2-clause BSD", text: digitaljs },
  { name: "JointJS", url: "https://github.com/clientIO/joint", use: "brought by DigitalJS", licence: "MPL-2.0" },
  { name: "elkjs", url: "https://github.com/kieler/elkjs", use: "brought by DigitalJS", licence: "EPL-2.0" },
  { name: "jQuery and jQuery UI", url: "https://jquery.com/", use: "brought by DigitalJS", licence: "MIT" },
  { name: "React", url: "https://react.dev/", use: "the pages", licence: "MIT" },
  { name: "react-markdown, remark-math, remark-gfm and rehype-katex", url: "https://github.com/remarkjs/react-markdown", use: "the written pages", licence: "MIT" },
  { name: "KaTeX", url: "https://katex.org/", use: "formulas", licence: "MIT" },
  { name: "driver.js", url: "https://driverjs.com/", use: "the guide shown on a first visit", licence: "MIT licence", text: driverjs },
  { name: "Barlow and Source Serif 4", url: "https://github.com/adobe-fonts/source-serif", use: "the fonts, served by this app", licence: "SIL Open Font License 1.1", text: fonts },
];

export function About() {
  const explaining = useContext(ExplainContext);
  const studying = useContext(StudyContext);
  const labs = CATALOGUE.filter((g) => g.id && available(g).length);
  const count = labs.reduce((sum, g) => sum + available(g).length, 0);
  return (
    <article>
      <h1>About ElectroVerse</h1>

      <h2>What it is, and who it is for</h2>
      <p>
        ElectroVerse is a virtual laboratory for electrical engineering students. Use it to prepare for a session at
        the real bench, or to check your work after one. It runs in a browser.
      </p>
      <p>
        Everything but saving a project works without an account. If you <a href="#/signup">sign up</a>, this server
        keeps your name, your email address, a scrambled (hashed) form of your password and the time you signed up, and
        your browser keeps a cookie that keeps you signed in for up to 30 days. A project you save in the{" "}
        <a href="#/open">open lab</a> keeps its circuit and your notes until you delete it. Readings are never saved:
        they come from the simulator each time.
      </p>
      {studying && (
        <p>
          If you switch on “Record my attempts for the study” on your account page, the server also keeps your account
          number, the time, the lab or project, whether you checked or ran, and any error codes. It is off until you do.
        </p>
      )}

      <h2>How an experiment works</h2>
      <Wire />

      <h2>What is inside</h2>
      <p>
        <a href="#/components">Pages on {ITEMS.filter((i) => i.kind === "component").length} components and{" "}
        {ITEMS.filter((i) => i.kind === "equipment").length} pieces of equipment</a>, and {count} experiments
        in {labs.length} groups:
      </p>
      <ul>
        {labs.map((g) => (
          <li key={g.id}>
            <a href={hrefOf(g.id!)}>{g.title}</a>: {available(g).length}
          </li>
        ))}
      </ul>

      <h2>How it works</h2>
      <p>
        Your browser sends the circuit you wired to the server, as a list of parts, values and wires. The server
        writes it out for <strong>ngspice</strong>, runs the simulation and sends back voltages and currents, which the
        browser draws.
      </p>
      <ul>
        <li><strong>Logic circuits</strong> are simulated in the browser by DigitalJS, as ideal logic levels.</li>
        <li><strong>Lamp wiring</strong> is checked in the browser by following what is connected to what.</li>
        <li><strong>Bit error rate (BPSK)</strong> is computed in the browser in TypeScript.</li>
        <li>
          <strong>Electrical machines</strong> are computed in the browser in TypeScript, from equivalent circuits and
          machine equations, with assumed ratings.
        </li>
        <li>
          <strong>The instruments on the equipment pages</strong> are teaching illustrations drawn in the browser from
          their settings. They are not circuit simulations.
        </li>
        {explaining && <li><strong>Explain</strong> sends the circuit and its results to Google's Gemini, only when you ask.</li>}
      </ul>

      <h2>What the results are, and are not</h2>
      <ul>
        <li>
          <strong>The device models are generic.</strong> The diodes, zener and transistors are textbook-style
          models and the op-amp is an approximation from a datasheet. None is the part on your bench.
        </li>
        <li>
          <strong>Nothing was measured on hardware.</strong> Expected readings come from calculations, not from
          instruments. A real circuit will read differently, above all where a diode or transistor sets the value.
        </li>
        <li>Circuits are simulated by ngspice. Logic circuits are simulated by DigitalJS, as ideal logic levels.</li>
        <li>The bit error rate lab is computed in TypeScript, and lamp wiring only checks what is connected.</li>
        <li>
          <strong>The machines lab is a calculated model of typical machines.</strong> Its figures are not measurements,
          and its ratings are assumed.
        </li>
        {explaining && <li>AI explanations can be wrong.</li>}
      </ul>

      <h2>Who made it</h2>
      <p>
        BSc thesis by <a href="https://github.com/mz-mukhtar">Mahi Zeki Mukhtar</a> and Dagim Getachew, Addis Ababa
        University.
      </p>
      <p>
        The experiments follow the laboratory manuals of the School of Electrical and Computer Engineering, Addis Ababa
        University.
      </p>

      <details className="software">
        <summary>Software and licences</summary>
        <ul>
          {SOFTWARE.map((s) => (
            <li key={s.name}>
              <a href={s.url}>{s.name}</a>: {s.use}. {s.licence}.
              {s.text && <details><summary>Licence text</summary><pre>{s.text}</pre></details>}
            </li>
          ))}
        </ul>
      </details>
    </article>
  );
}
