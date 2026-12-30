# ElectroVerse

ElectroVerse is a virtual electrical engineering laboratory that runs in a web browser: you wire a circuit, run it in
a real circuit simulator, and compare the readings with your own calculation. It is for electrical engineering
students who want to prepare for a session at the real bench, or check their work after one.

![The home page](docs/screenshots/home.png)

| An experiment | Its solution | An equipment page |
|---|---|---|
| ![A Wheatstone bridge with its simulated readings](docs/screenshots/experiment.png) | ![A worked solution](docs/screenshots/solution.png) | ![An oscilloscope to try](docs/screenshots/equipment.png) |

## Features

- **32 experiments in 6 groups.** Circuit Basics (8), Diodes and Transistors (7), Amplifiers and Oscillators (6),
  Digital Electronics (6), Building Wiring (4) and Communication Systems (1).
- **Three tabs for each experiment.** *Manual* has the aim, theory and steps. *Experiment* is the bench, where you
  wire, change and run the circuit. *Solution* has the worked answer, hidden until you ask for it.
- **26 component and equipment pages.** 18 components, from resistor to binary counter, and 8 pieces of equipment, from
  breadboard to oscilloscope. Each page says what the part does, how to identify it and how to connect and test it, and
  links the experiments that use it. The oscilloscope, multimeter, DC power supply, function generator and breadboard
  also have a panel to try, with tasks that check themselves, and an animation of how it works.
- **Build it yourself.** The bench opens with an empty board and only the parts of that circuit. *Check my circuit*
  compares what is joined to what with the experiment's circuit, and explains at most three problems, by fixed rules.
  *Show circuit* gives the wired circuit and every part.
- **A guided tour.** It starts on the first visit, and again from the "Show me around" button.
- **An Explain button.** It asks Google's Gemini to explain the results of your circuit in words. It is optional.

There is no login and no database.

## Run it

You need [Git](https://git-scm.com/) and [Docker](https://docs.docker.com/get-docker/) with Docker Compose. The first
build also needs an internet connection. It takes a few minutes, or longer on a slow connection.

```sh
git clone https://github.com/mz-mukhtar/electroverse.git
cd electroverse
docker compose up -d --build
```

Open <http://localhost:8000>.

To stop it:

```sh
docker compose down
```

**If port 8000 is busy**, Docker says that the port is already allocated or in use. Choose any free port, such as 8099.
Create a file named `.env` in the project folder with this line, run `docker compose up -d --build` again, and open
<http://localhost:8099>. If 8099 is busy too, try another number:

```
HOST_PORT=8099
```

The app answers only on your own computer, not on the network.

## Optional: AI explanations

Everything except the Explain button works without a key. To turn it on, get a Gemini API key from
[Google AI Studio](https://aistudio.google.com/), and put it in the `.env` file in the project folder:

```
GEMINI_API_KEY=your-key-here
```

Then run `docker compose up -d` again. Git ignores `.env`, and it is not copied into the Docker image. Never commit it
or share it.

Explain sends your circuit and its simulated results to Google, and only when you press the button. To limit the cost,
one student can ask 5 times a minute, and everyone together 20 times a minute and 300 times a day.

## Tests

**JavaScript tests and build.** These need [Node.js](https://nodejs.org/) 24:

```sh
npm ci
npm test
npm run build
```

**Python tests**, in Docker, because they need ngspice:

```sh
docker compose run --rm --build test
```

**Live check** of every expected reading against the simulator. Start the app first, and use your own port if you
changed it. Without `SIM_URL` this check is skipped:

```sh
SIM_URL=http://localhost:8000 npx vitest run tests/solutions.live.test.ts
```

It also lists the readings where the hand calculation and the simulator are more than 5 % apart. That is expected for
some circuits, and their solutions say so.

## How it works

```mermaid
flowchart LR
    B["Browser<br>React and TypeScript"] -- "circuit as JSON" --> A["FastAPI<br>checks it and writes the netlist"]
    A -- "netlist" --> N["ngspice"]
    N -- "voltages and currents" --> A
    A -- "results" --> B
    A -. "only for Explain" .-> G["Gemini"]
    G -. "text" .-> A
```

One container holds the web app, the API and ngspice. The browser never sends netlist text: the server builds it from
allowed part types and numeric values only.

These parts do not use ngspice:

- **Logic circuits** in Digital Electronics are simulated in the browser by DigitalJS, as ideal logic levels. Its
  analogue circuits do use ngspice.
- **Building Wiring** follows what is connected to what, with its own check in the browser.
- **Bit error rate** in Communication Systems is computed in the browser in TypeScript.
- **The instruments on the equipment pages** are teaching illustrations, drawn from their settings.

## Project structure

| Folder | What is in it |
|---|---|
| `src/core/` | Shared types, units and measurements, and the behaviour of the equipment-page instruments |
| `src/labs/` | One folder for each lab, with its circuits as JSON |
| `src/ui/` | The pages, the circuit bench, the guide and the styles |
| `src/content/` | The written manuals, solutions and component pages, in Markdown |
| `api/` | The FastAPI server: netlist builder, ngspice runner, Explain and the device models |
| `public/photos/` | The component and equipment photos, with their credits |
| `tests/` | JavaScript tests (`*.test.ts`) and Python tests (`test_*.py`) |
| `design/` | Design notes and page mock-ups |
| `docs/screenshots/` | The pictures in this file |

`AGENTS.md` has the rules for working on the code.

## Limits

- **The device models are generic.** The diodes and transistors are textbook-style models and the op-amp is an
  approximation from a datasheet. None is the exact part on your bench.
- **The check wants the same connections.** Identical parts may stand in for each other, and resistors, capacitors
  and inductors may be turned round. Another circuit that would work as well, with two parts in series the other way
  about for instance, is not accepted. A value you have changed is not checked.
- **The 555 timer, the NAND gate and the 74121 one-shot are simplified models.** The 555 has no delays, so it cannot show how fast a real
  one is. The gate draws no input current, so a real 7400 switches at somewhat different voltages.
- **Nothing was measured on hardware.** Expected readings come from calculations, so a real circuit will read
  differently.
- **The written content is a draft.** The manuals, solutions and component pages have not yet been checked by a
  teacher, and each says "Draft, not yet checked".
- **AI explanations can be wrong.**

## Credits

ElectroVerse is a BSc thesis by Mahi and Dagim Getachew, Addis Ababa University.

It is built with [ngspice](https://ngspice.sourceforge.io/), [FastAPI](https://fastapi.tiangolo.com/),
[React](https://react.dev/), [React Flow](https://reactflow.dev/), [DigitalJS](https://github.com/tilk/digitaljs),
[KaTeX](https://katex.org/), [driver.js](https://driverjs.com/) and [Vite](https://vite.dev/). The About page in the
app lists the software and its licences.

- [Photo credits](public/photos/CREDITS.md)
- [Where the device models come from](api/models/SOURCES.md)
