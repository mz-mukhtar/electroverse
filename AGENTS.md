Project: ElectroVerse, a browser virtual lab for electrical engineering students.
Stack: React, TypeScript, Vite, @xyflow/react, Python, FastAPI, ngspice, Docker.
One container: FastAPI in api/ serves the web app, /api/simulate and /api/explain.
The browser sends circuit JSON, never netlist text. The server builds the
netlist from allowed part types and numeric values only.
No database, no login.
Folders: src/core (shared types), src/labs/<name>, src/ui, api, tests.
Each lab exports: id, title, experiments, and a React view.
Simulation results come only from ngspice. Never fake or hard-code them.
Exceptions, which are not ngspice: lamp wiring (src/labs/wiring) uses its own
connection check, communications (src/labs/comms) is computed in TypeScript, and
digital logic (src/labs/digital) by DigitalJS.
Stay inside the folders named in your task.
Before finishing: npm run build, npm test, pytest and docker compose build
must pass.
