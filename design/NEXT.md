# Next round

design/DESIGN.md and AGENTS.md still apply. Mockups show layout, not app code.

## 1. About page
Restyle it in the new look, in this order:
- What ElectroVerse is and who it is for.
- How an experiment works (Read, Predict, Experiment, Check).
- What is inside, with counts from the catalogue.
- How it works: browser, server, ngspice; logic, wiring and BPSK where they differ.
- What the results are and are not (keep the current points).
- Who made it: BSc thesis by Mahi and Dagim Getachew, Addis Ababa University.
- Software and licences last, as one compact collapsed list.

## 2. Components and equipment (components.mockup.html)
A top-level section at #/components, in the header between Home and Labs.
- Components: resistor, capacitor, inductor, diode, zener, transistor, op-amp.
- Equipment: breadboard, DC power supply, multimeter, function generator,
  oscilloscope.
- Each page: photo, circuit symbol (components), what it does, key properties
  and formulas, how to identify it and read its value, how to connect and test
  it in the lab, safety and common mistakes, and which experiments use it
  (worked out from the experiment data, not typed in).
- Resistor gets the colour-code reader. Components with a simulator model get
  "Try it on the bench" with a small circuit that shows their behaviour. The
  voltage divider becomes the resistor's try-it circuit.
- Text is Markdown in src/content/parts/ with reviewed: false and the draft label.
- Photos are public/photos/<id>.jpg. Show a labelled placeholder while a file is
  missing. Downloaded ones come from Wikimedia Commons (CC0, public domain, CC BY
  or CC BY-SA only) and are credited in public/photos/CREDITS.md.

The components section is now the starting point. Home's main button is "Meet
the components" (home.mockup.html). Remove "Start here" from the voltage divider
and list it after the labs. Keep its old links working.

## 3. Solution tab
Manual | Experiment | Solution, at #/labs/<lab>/<experiment>/solution.
- Opens on "Try it yourself first" with a "Show the solution" button.
- Content: given values, method and why, numbered steps with the numbers put in,
  a table of answers, and how they compare with the simulator.
- Labs I to III: take the working from design/hand-calculations.md. Check every
  number against the current circuits. Where the two differ by more than 5%,
  show both, say why, and list it in your report.
- Other experiments: truth tables or derivations. Never present a value as
  measured.
- Files in src/content/solutions/, reviewed: false, with the draft label.

## 4. Guide across the whole app
Do this last, so it covers the new pages.
- One tour that moves between pages: Home, Components (resistor), Labs, Lab I,
  the I-1 manual, its Solution tab, then its Experiment tab (parts, value, run,
  readings).
- Starts on the first visit to any page. "Show me around" is in every header and
  starts from the current page's part of the tour.
- Next and Back cross pages. Skip and Esc end it everywhere.
- Do not reveal a solution or change a circuit while touring.

## Small fix
The previous and next arrows beside an experiment title need visible labels or
tooltips.
