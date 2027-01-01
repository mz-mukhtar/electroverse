Project: ElectroVerse, a browser virtual lab for electrical engineering students.
Stack: React, TypeScript, Vite, @xyflow/react, Python, FastAPI, ngspice, Docker.
One container: FastAPI in api/ serves the web app, /api/simulate, /api/account,
/api/projects, /api/invites, /api/public, /api/classes, /api/class-invites,
/api/admin, /api/attempts, /api/features and /api/explain.
The browser sends circuit JSON, never netlist text. The server builds the
netlist from allowed part types and numeric values only.
Accounts are allowed and optional: every page works signed out. The database is
SQLite (Python's sqlite3, no other database package) in DATA_DIR, default /data.
Passwords are hashed with scrypt, only the hash of a session token is stored, and
account and project requests from another origin are refused. Keep it that way.
The database upgrades itself: add to MIGRATIONS in api/db.py, never edit one.
The open lab (src/ui/projects) reuses the bench; do not write a second one.
Readings are never stored.
A project has an owner, editors and viewers. Every route on one goes through
access() in api/projects.py: others get 404, a member without the right 403 in
plain words. Pages only hide or disable. A new route goes into the table in
tests/test_groups.py. Members see names, never emails or tokens.
A project with members is edited over the WebSocket in api/live.py: small
changes (api/ops.py, mirrored in src/core/ops.ts), checked and ordered by the
server, which picks the part ids. Origin and session are checked before
accepting, the role in the database on every change. A route that changes a
project calls notices.changed(). SQLite never runs on the event loop. The app is
one process: rooms are in memory.
Merging (api/merge.py) is on the server only.
The roles admin and instructor are set only by python -m api.roles, never by a
web request.
Public projects (api/public.py): one saved version is public, never the draft.
A public answer holds title, author, date, board and documentation, nothing
else. What is not published, or hidden, answers 404. A copy keeps its credit as
words. "Rebuild this" and a class's reference circuit both go through
must_be_checkable(), and are checked in the browser by checkCircuit.
Documentation never loads images from other sites: they are shown as links.
Reports and hiding (api/moderation.py): every /api/admin route goes through
an_admin(), 404 for others. An admin sees the reported item, not the rest of a
private project. Hidden is on the project, so publishing again does not undo it.
Classes (api/classes.py): every route on one goes through class_of(). Students
never see each other, the member list, or that there is a reference. A
submission is a copy, not a link to the project. A new route goes into the
table in tests/test_classes.py.
The printed reports (src/ui/print) are the browser's own print; no PDF library.
Every lab has one. None prints readings or a pass mark for a circuit, wiring or
settings that have since changed: it says why not.
Error codes are one list, src/core/errors.json, read by the pages and the server;
each has a help page. Every /api/simulate error has a code, in plain words,
never ngspice's text. A circuit warning never blocks Run.
The attempt log is off unless ENABLE_ATTEMPT_LOG=1 and the student has switched
it on. It holds user id, time, lab or project, action and codes, nothing else.
The AI explanation is hidden unless ENABLE_EXPLAIN=1. Keep its code.
Folders: src/core (shared types), src/labs/<name>, src/ui, api, tests.
Each lab exports: id, title, experiments, and a React view.
The machines bench (src/labs/machines/bench.ts) locks connections while the
power is on, wants supplies at zero to switch on, trips above 125 % of rating
and shows nothing with the power off. Its ratings are only in ratings.ts.
Simulation results come only from ngspice. Never fake or hard-code them.
Exceptions, which are not ngspice: lamp wiring (src/labs/wiring) uses its own
connection check, communications (src/labs/comms) is computed in TypeScript,
digital logic (src/labs/digital) by DigitalJS, and electrical machines
(src/labs/machines): ngspice does not model these machines, so they are computed
in TypeScript from equivalent-circuit and machine equations. Every machines
screen and report says "Calculated model of a typical machine. These are not
measurements." The ratings are assumed, are all in src/labs/machines/ratings.ts,
and the models are pure functions with no React, each unit tested. The
instruments on the equipment pages (src/core/instruments, drawn by
src/ui/parts/instruments) are teaching illustrations computed in TypeScript;
each says so under its panel.
Stay inside the folders named in your task.
Before finishing: npm run build, npm test, pytest and docker compose build
must pass.
