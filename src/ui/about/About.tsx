import digitaljs from "./digitaljs.txt?raw";
import driverjs from "./driver.txt?raw";
import fonts from "./fonts.txt?raw";
import reactFlow from "./react-flow.txt?raw";

export function About() {
  return (
    <article>
      <h2>About ElectroVerse</h2>
      <p>A virtual laboratory for electrical engineering students.</p>

      <h3>What the results are, and are not</h3>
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
        <li>AI explanations can be wrong.</li>
      </ul>

      <h3>Software this is built on</h3>
      <h4><a href="https://ngspice.sourceforge.io/">ngspice</a></h4>
      <p>
        The circuit simulator, run on the server. Mostly under the 3-clause BSD licence (copyright the Regents of
        the University of California and others), with some parts under the LGPL-2, GPL-2+ and other licences. The
        full list is in the server image at <code>/usr/share/doc/ngspice/copyright</code>.
      </p>
      <h4><a href="https://reactflow.dev/">React Flow</a></h4>
      <p>The circuit bench and wiring boards. MIT licence.</p>
      <details><summary>Licence text</summary><pre>{reactFlow}</pre></details>
      <h4><a href="https://github.com/tilk/digitaljs">DigitalJS</a></h4>
      <p>The logic simulator and gate drawings. 2-clause BSD licence.</p>
      <details><summary>Licence text</summary><pre>{digitaljs}</pre></details>
      <h4><a href="https://driverjs.com/">driver.js</a></h4>
      <p>The guide shown on a first visit. MIT licence.</p>
      <details><summary>Licence text</summary><pre>{driverjs}</pre></details>
      <h4>
        <a href="https://github.com/jpt/barlow">Barlow</a> and{" "}
        <a href="https://github.com/adobe-fonts/source-serif">Source Serif 4</a>
      </h4>
      <p>The fonts, served by this app. SIL Open Font License 1.1.</p>
      <details><summary>Licence text</summary><pre>{fonts}</pre></details>
      <p>
        DigitalJS brings with it <a href="https://github.com/clientIO/joint">JointJS</a> (MPL-2.0),{" "}
        <a href="https://github.com/kieler/elkjs">elkjs</a> (EPL-2.0) and jQuery with jQuery UI (MIT). The app also
        uses React (MIT), and for the manual pages react-markdown, remark-math,
        remark-gfm and rehype-katex with <a href="https://katex.org/">KaTeX</a> (all MIT).
      </p>
    </article>
  );
}
