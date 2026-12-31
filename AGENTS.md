Project: ElectroVerse, a browser virtual lab for electrical engineering students.
Stack: React, TypeScript, Vite, @xyflow/react, Python, FastAPI, ngspice, Docker.
One container: FastAPI in api/ serves the web app, /api/simulate, /api/account,
/api/projects, /api/attempts, /api/features and /api/explain.
The browser sends circuit JSON, never netlist text. The server builds the
netlist from allowed part types and numeric values only.
Accounts are allowed and optional: every page works signed out. The database is
SQLite (Python's sqlite3, no other database package) in DATA_DIR, default /data.
Passwords are hashed with scrypt, only the hash of a session token is stored, and
account and project requests from another origin are refused. Keep it that way.
The database upgrades itself: add to MIGRATIONS in api/db.py, never edit one.
The open lab (src/ui/projects) reuses the bench; do not write a second one. A
project is only its owner's: others get 404. Readings are never stored.
Error codes are one list, src/core/errors.json, read by the pages and the server;
each has a help page. Every /api/simulate error has a code, in plain words,
never ngspice's text. A circuit warning never blocks Run.
The attempt log is off unless ENABLE_ATTEMPT_LOG=1 and the student has switched
it on. It holds user id, time, lab or project, action and codes, nothing else.
The AI explanation is hidden unless ENABLE_EXPLAIN=1. Keep its code.
Folders: src/core (shared types), src/labs/<name>, src/ui, api, tests.
Each lab exports: id, title, experiments, and a React view.
Simulation results come only from ngspice. Never fake or hard-code them.
Exceptions, which are not ngspice: lamp wiring (src/labs/wiring) uses its own
connection check, communications (src/labs/comms) is computed in TypeScript, and
digital logic (src/labs/digital) by DigitalJS. The instruments on the equipment
pages (src/core/instruments, drawn by src/ui/parts/instruments) are teaching
illustrations computed in TypeScript; each says so under its panel.
Stay inside the folders named in your task.
Before finishing: npm run build, npm test, pytest and docker compose build
must pass.
