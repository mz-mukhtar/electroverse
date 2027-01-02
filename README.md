# ElectroVerse

ElectroVerse is a virtual electrical engineering laboratory that runs in a web browser: you wire a circuit, run it in
a real circuit simulator, and compare the readings with your own calculation. It is for electrical engineering
students who want to prepare for a session at the real bench, or check their work after one.

![The home page](docs/screenshots/home.png)

| An experiment | Its solution | An equipment page |
|---|---|---|
| ![A Wheatstone bridge with its simulated readings](docs/screenshots/experiment.png) | ![A worked solution](docs/screenshots/solution.png) | ![An oscilloscope to try](docs/screenshots/equipment.png) |

## Features

- **An open lab.** An empty board for your own circuits, which you can save as a project.
- **Shared projects.** Invite others by link to edit or to look on. Everyone on a branch works on one live board, with
  comments and a chat.
- **Public projects.** Publish a saved version for anyone to view and run. Others can copy it, or rebuild it from its
  parts and have their wiring checked.
- **Classes.** An instructor sets assignments, students hand in a saved circuit, and the instructor runs it, writes
  feedback and sees the common errors.
- **A lab report.** *Print or save as PDF* on a project or on any experiment.
- **43 experiments in 7 groups.** Circuit Basics (8), Diodes and Transistors (7), Amplifiers and Oscillators (6),
  Digital Electronics (6), Building Wiring (4), Communication Systems (1) and Electrical Machines (11).
- **A machines lab.** Transformers, induction motors and DC machines on a virtual bench with a nameplate, switches,
  meters, a readings table and your own results to check. See [Electrical machines](#electrical-machines).
- **Three tabs for each experiment.** *Manual* has the aim, theory and steps. *Experiment* is the bench, where you
  wire, change and run the circuit. *Solution* has the worked answer, hidden until you ask for it.
- **26 component and equipment pages.** 18 components, from resistor to binary counter, and 8 pieces of equipment, from
  breadboard to oscilloscope. Each page says what the part does, how to identify it and how to connect and test it, and
  links the experiments that use it. Every piece of equipment also has a panel to try, with tasks that check
  themselves, and an animation of how it works.
- **Build it yourself.** The bench opens with an empty board and only the parts of that circuit. *Check my circuit*
  compares what is joined to what with the experiment's circuit, and explains at most three problems, by fixed rules.
  *Show circuit* gives the wired circuit and every part.
- **Error help.** Each problem has a help page with its cause, its fix and an example, listed at `#/help`. A guided
  experiment says what is wrong, why it matters and how to fix it; the open lab gives hints about common faults.
- **A guided tour.** It starts on the first visit, and again from the "Show me around" button.
- **Accounts, if you want one.** Sign up with a name, an email and a password. Every page works without an account.
- **An Explain button**, off unless the server turns it on. It asks Google's Gemini to explain the results of your
  circuit in words.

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

## Open lab and projects

The **open lab** (`#/open`, linked from the Labs page) is an empty board with every part and all three analyses. It has
undo and redo (Ctrl+Z, Ctrl+Shift+Z), and works without an account. **Check circuit** looks for common faults (no
ground, a terminal with no wire, a shorted source, an ammeter across a part, a voltmeter in series, an op-amp without a
supply, a sweep with no source) and gives a hint for each. A failed run shows them too. None of them stops a run.

Signed in, **Save as project** keeps the board, and *My projects* lists what you have. A project:

- saves itself shortly after each change. A second tab cannot overwrite the first: it is told, and offers to reload;
- has **versions**, named points with a note that are never edited. Restoring one first saves unsaved work as a version;
- has **branches**, each started from a version with a draft of its own. The owner can merge one into main;
- **compares** two versions: parts, values, wires, and the readings, by simulating both again. No readings are stored;
- has a **Documentation** tab (aim, parts, steps, theory, observations) in Markdown, saved and versioned with the circuit.

One account holds up to 100 projects, and a project up to 200 versions and 20 branches. Each documentation field holds
5,000 characters. A whole project must also fit in one 64 KB request, so five full fields of a non-Latin script would
not.

### Work on a project together

On the project's **People** tab the owner makes a link for an *editor* or a *viewer* and passes it on. The app sends no
email. Whoever opens the link signs in or signs up, sees what they are invited to, and joins with a button. A link lasts
7 days; the owner can switch it off, and a new link replaces the old one for that role.

| | Owner | Editor | Viewer |
|---|---|---|---|
| Open, run, compare, read versions, comment, chat | yes | yes | yes |
| Change the board and the documentation, save and restore versions, make branches | yes | yes | |
| Rename, delete, invite, change roles, remove members, merge | yes | | |

- **Live board.** Everyone on the same branch shares one board and sees who is there and what they have selected. If two
  people change the same part, the later change wins. A documentation field has one writer at a time, and is let go when
  they leave it, lose the connection or write nothing for a minute. Undo takes back only your own changes. When the
  connection is lost the board is read-only until it is back. Everyone runs the simulation for themselves, and readings
  are marked old when the board changes. A project without members saves itself as before.
- **Comments** belong to a version, and the **chat** to the project. Both are plain text.
- **Merging** a branch into main first shows what differs. What only one side changed is taken as it is; where both
  changed the same thing, the owner picks, and nothing is saved until all is picked. Main as it was is saved as a version
  first. Branches made before this feature have no known starting point, so every difference is asked.
- **Leaving.** Someone removed is out at once, and the invite links are switched off with them. What they made stays.

Members see each other's names, never email addresses. The limits, besides those above:

| What | Limit |
|---|---|
| Members of a project | 20, besides the owner |
| Comments | 200 for each version, 2,000 characters each, 20 a minute for each person |
| Chat | the last 500 messages are kept, 1,000 characters each, 20 in 30 seconds for each person |
| Opening or using invite links | 30 in 15 minutes for each account, 300 for each address |
| Live connections | 10 for each person, 64 KB for each message, 200 messages in 5 seconds |

## Public projects

The owner of a project publishes **one saved version** from its *Versions* tab. The page asks first, because the owner's
name, the circuit and the documentation can then be seen by everyone, signed in or not. The draft, other versions,
branches, comments, chat and members stay private. Publishing again replaces what is public, and unpublishing takes it
away at once.

- The **gallery** (`#/gallery`) lists public projects, newest first, 24 on a page, with a search by title.
- **Copy to my projects** gives a signed-in visitor a private project of their own, marked "Based on … by …". The credit and the
  copy stay if the original goes.
- **Rebuild this**, if the owner switches it on, hands out the circuit's parts with their values and no wires, and checks
  what is wired as in the guided experiments. The board needs exactly one ground, no faults that *Check circuit* finds,
  a run that works, and at most 30 parts. A rebuild is not saved.
- Images in documentation are shown as links, so that no other site learns who is reading.

**Reports.** Someone signed in can report a public project, and a member can report a chat message, once each and at most
10 an hour. Admins see the reports at `#/admin`, with a few messages around a reported one and nothing else of a private
project, and can hide, unhide or dismiss. A hidden project leaves the gallery and its public link works only for its
owner, who is told, also if it is published again. Copies made before stay. What each admin did is recorded.

## Classes

An **instructor** makes a class on the *Classes* page and passes on its link, which lasts 7 days and can be switched off.
Before joining, a student is told what the instructor will see: their name, their email and what they submit.

- An **assignment** has a title, instructions, and if wanted a due date and a reference circuit from one of the
  instructor's own saved versions. Students are never sent the reference.
- A student **submits** a saved version of a project they own or can edit. The class keeps a copy, so later changes to the
  project do not touch it. They can submit again until it is reviewed. Late work is marked late.
- The instructor opens each submission read-only, can run it, and writes **feedback** and if wanted a mark out of 100.
- **Common errors** counts, in the instructor's browser, the errors in what was submitted, not in every attempt.
- Students see only their own work, never each other's nor the list of members. Work stays with a class when a student
  leaves it, and is deleted when the class is.

| What | Limit |
|---|---|
| Students in a class | 200 |
| Assignments in a class | 50 |
| Classes of one instructor | 50 |

## Electrical machines

The eleven experiments follow the machines laboratory manual. ngspice does not model these machines: **every figure is
computed in TypeScript from equivalent-circuit and machine equations**, and each screen and report says "Calculated
model of a typical machine. These are not measurements."

The manual gives no ratings, so the ratings and parameters are **assumed typical values**, shown on each bench's
nameplate. They are all in [`src/labs/machines/ratings.ts`](src/labs/machines/ratings.ts), so that a lab can put in its
own nameplates. The unit tests (`tests/machines*.test.ts`) state what the present values give and would need the new
figures.

- Connections are chosen with selectors, not wired. They are locked while the power is on.
- A supply must be at zero before it is switched on, and a running current above 125 % of rating opens the breaker.
  Starting surges do not, except a DC motor started with too little resistance.
- Changing a connection clears its readings table, after asking. The starting methods and the terminal search keep
  theirs, as each row says what it was taken with.
- A typed result is marked right within 5 %, or 10 % where the manual's method is approximate.
- Nothing is sent to the server or stored.

## Lab reports

**Print or save as PDF** opens the browser's own print window, where "Save as PDF" is one of the printers. It is on the
*Readings* tab of a project or an experiment. Every report has the name (a blank line when signed out) and the date.

| Report | What is on it |
|---|---|
| Circuit bench | the circuit, its parts and values, the readings and graphs of the last run, the documentation or notes |
| Electrical machines | the nameplate, each connection diagram, the readings, graphs, your results and the calculated-model line |
| Building wiring | the task, the board and its wires, and the result of the check |
| Logic circuits | the circuit, and every input switch and output as it is |
| Communications | the settings, the plots and the table |

A report never carries readings or a pass mark for something since changed: it says so and leaves them out.

## Accounts

Anyone who can reach the app can sign up, with a name, an email address and a password of at least 8 characters. No
email is sent, so an address is not checked. An account is needed only to save, copy, join or report something.

Accounts are kept in an SQLite database in the Docker volume `data`. They stay when you rebuild, restart or run
`docker compose down`. **`docker compose down -v` deletes them.**

A session lasts 30 days. Passwords are stored as salted scrypt hashes, and session tokens only as hashes. Attempts are
limited: for one email, 10 sign-ins in 15 minutes and 5 sign-ups in an hour; for one address, 100 of each in the same
times, so that a class behind one address can all get in. The limits are forgotten when the app restarts.

### Reset a password

Nobody can be sent a reset link, so whoever runs the server does this, with the app running:

```sh
docker compose exec app python -m api.reset_password student@example.com
```

It prints a temporary password, once, and signs the user out everywhere. Pass it to the user, who can then change it
on the account page: click your name at the top.

### Make someone an admin or an instructor

Only whoever runs the server can, with the app running. No page or request can do it:

```sh
docker compose exec app python -m api.roles teacher@example.com instructor on
docker compose exec app python -m api.roles teacher@example.com admin off
```

With plain Docker, use the container's name, as `docker ps` shows it:

```sh
docker exec electroverse-app-1 python -m api.roles teacher@example.com instructor on
```

It takes effect at once. An instructor whose role is switched off keeps the classes but cannot open them until it is on
again.

### Back up the database

With the app running, this copies the database to a new file in the volume and prints its path:

```sh
docker compose exec app python -m api.backup
```

Then copy that file out of the volume, using the path it printed:

```sh
docker compose cp app:/data/backups/electroverse-YYYYmmdd-HHMMSS.db .
```

A copy that stays in the volume is lost with it. The file holds names, email addresses, password hashes, projects, classes
and the attempt log, so keep it private. To put a backup back, which replaces every account now in the database:

```sh
docker compose stop app
docker compose run --rm -T app sh -c 'rm -f /data/electroverse.db-wal /data/electroverse.db-shm && cat > /data/electroverse.db' < electroverse-YYYYmmdd-HHMMSS.db
docker compose start app
```

## Settings

Put any of these in the `.env` file in the project folder, then run `docker compose up -d` again.

| Setting | What it does |
|---|---|
| `HOST_PORT=8099` | The port on your computer. The default is 8000. |
| `COOKIE_SECURE=1` | The browser sends the session cookie over HTTPS only. Set it when the app is served over HTTPS. |
| `TRUST_PROXY=1` | Limits attempts by the last address in `X-Forwarded-For`, not the connection's. Set it only behind a proxy you run that adds that header: otherwise anyone can write it. |
| `ENABLE_EXPLAIN=1` | Shows the Explain tab and turns its API on. |
| `ENABLE_ATTEMPT_LOG=1` | Lets students switch on the attempt log for the study. See below. |
| `GEMINI_API_KEY=...` | The key Explain needs. |

Each of the four switches is on only when set to `1`. The database folder inside the container is `DATA_DIR`, `/data`
unless you change it.

Behind a proxy:

- Keep the `Host` header as the browser sent it: account requests and live connections that seem to come from another site
  are refused.
- Pass **WebSocket upgrades** for `/api/projects/`, and let a connection stay open for at least a minute without traffic.
  Without them, shared projects stay on "Connecting…" or "Reconnecting…" and cannot be edited. In nginx:

  ```nginx
  location / {
      proxy_pass http://127.0.0.1:8000;
      proxy_http_version 1.1;
      proxy_set_header Host $http_host;
      proxy_set_header Upgrade $http_upgrade;
      proxy_set_header Connection $http_connection;
      proxy_read_timeout 75s;
  }
  ```

Run **one** copy of the app, with one worker process. Who is on a live board, and who is writing where, is kept in its
memory, so two copies would not see each other's people. The boards themselves are in the database.

## Optional: the attempt log

Off by default. Something is recorded only when the server has `ENABLE_ATTEMPT_LOG=1` **and** the signed-in student has
switched on *Record my attempts for the study* on their account page, which is off until they do. One record is the
account number, the time, the experiment or project, whether it was a check or a run, and the error codes. No circuit and
no typed text. Switching it off stops new records; earlier ones stay until the account is deleted from the database.

To list the records, with the app running:

```sh
docker compose exec app python -c "import sqlite3; [print(*row) for row in sqlite3.connect('/data/electroverse.db').execute('SELECT user_id, datetime(at, \'unixepoch\'), place, action, codes FROM attempts')]"
```

The circuit checks of the guided experiments and the open lab are recorded, and simulator runs. The lamp wiring, logic,
communications and machines labs have checks of their own and are not.

## Optional: AI explanations

The Explain tab is hidden and its API is off unless you turn it on. Get a Gemini API key from
[Google AI Studio](https://aistudio.google.com/), and put both lines in the `.env` file in the project folder:

```
ENABLE_EXPLAIN=1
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

**End-to-end tests** drive the real pages in Chromium, Firefox, WebKit and on a phone with touch. They need Node.js and
Docker. The first time, install the browsers:

```sh
npm ci
npx playwright install chromium firefox webkit
npm run e2e
```

The suite starts its own copy of the app, the Compose project `ev-e2e` on port 8199, rebuilds it from your files, and
restarts it and **empties its database** as it goes. Your normal app and its accounts are not touched. To run a part of
it, or one browser:

```sh
npm run e2e -- versions --project=firefox
node e2e/summary.mjs
```

`summary.mjs` prints the last run as a table. WebKit needs Ubuntu or Debian; on another Linux the suite runs it from
Playwright's Docker image, which it downloads once. When you are done, `docker compose -p ev-e2e down -v` removes the
test copy.

## How it works

```mermaid
flowchart LR
    B["Browser<br>React and TypeScript"] -- "circuit as JSON" --> A["FastAPI<br>checks it and writes the netlist"]
    B -- "sign up, sign in" --> A
    B <-- "live board and chat (WebSocket)" --> A
    A -- "accounts, sessions, projects" --> D[("SQLite")]
    A -- "netlist" --> N["ngspice"]
    N -- "voltages and currents" --> A
    A -- "results" --> B
    A -. "only for Explain, if on" .-> G["Gemini"]
    G -. "text" .-> A
```

One container holds the web app, the API and ngspice. The browser never sends netlist text: the server builds it from
allowed part types and numeric values only.

These parts do not use ngspice:

- **Logic circuits** in Digital Electronics are simulated in the browser by DigitalJS, as ideal logic levels. Its
  analogue circuits do use ngspice.
- **Building Wiring** follows what is connected to what, with its own check in the browser.
- **Bit error rate** in Communication Systems is computed in the browser in TypeScript.
- **Electrical Machines** is computed in the browser in TypeScript, from equivalent-circuit and machine equations, with
  assumed ratings.
- **The instruments on the equipment pages** are teaching illustrations, drawn from their settings.

## Project structure

| Folder | What is in it |
|---|---|
| `src/core/` | Shared types, units and measurements, and the behaviour of the equipment-page instruments |
| `src/labs/` | One folder for each lab, with its circuits as JSON |
| `src/ui/` | The pages, the circuit bench, the guide and the styles |
| `src/content/` | The written manuals, solutions and component pages, in Markdown |
| `api/` | The FastAPI server: netlist builder, ngspice runner, accounts, projects and their live board, Explain and the device models |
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
- **The machine models are simple.** Transformer cores are linear, losses other than those listed are left out, and the
  ratings are assumed. A real machine will read differently.
- **AI explanations can be wrong.**

## Credits

ElectroVerse is a BSc thesis by [Mahi Zeki Mukhtar](https://github.com/mz-mukhtar) and Dagim Getachew, Addis Ababa University.

It is built with [ngspice](https://ngspice.sourceforge.io/), [FastAPI](https://fastapi.tiangolo.com/),
[React](https://react.dev/), [React Flow](https://reactflow.dev/), [DigitalJS](https://github.com/tilk/digitaljs),
[KaTeX](https://katex.org/), [driver.js](https://driverjs.com/) and [Vite](https://vite.dev/). The About page in the
app lists the software and its licences.

- [Photo credits](public/photos/CREDITS.md)
- [Where the device models come from](api/models/SOURCES.md)
