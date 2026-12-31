// The live board as a page keeps it, against a stand-in for api/live.py that
// may answer late, out of step between pages, or not at all.
import type { Edge } from "@xyflow/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canonical, noDocs, type Drawing, type PlacedPart, type ProjectBoard } from "../src/core/board";
import type { Analysis, Wire } from "../src/core/circuit";
import { wireKey } from "../src/core/compare";
import { liveBoard, type LiveBoard, type Socket } from "../src/core/live";
import { applyOps, diffBoards, freeId, mapOp, renameParts, type Op } from "../src/core/ops";
import { boardOf, drawingOf, patchBoard } from "../src/ui/bench/flow";
import type { PartNodeType } from "../src/ui/bench/PartNode";

const resistor = (id: string, value = 1000, x = 0): PlacedPart => ({ part: { id, type: "resistor", value }, x, y: 0, rotate: 0 });
const wire = (a: string, b: string): Wire => {
  const end = (t: string) => ({ part: t.split(".")[0], terminal: t.split(".")[1] });
  return { from: end(a), to: end(b) };
};
const START: ProjectBoard = { parts: [resistor("R1")], wires: [], analysis: { type: "op" }, docs: noDocs };
const INFO = { id: 1, name: "Bridge", owner: "Abebe", members: [], branches: [], versions: [] };
/** Ignores where parts are in the list, and which end of a wire comes first. */
const plain = (d: Drawing) => canonical({
  parts: [...d.parts].sort((a, b) => (a.part.id < b.part.id ? -1 : 1)), wires: d.wires.map(wireKey).sort(), analysis: d.analysis,
});

class Server {
  board = START;
  revision = 1;
  links: Link[] = [];
  last = new Map<string, { seq: number; added: string[]; refused: string[] }>();
  /** How often each change was really made. */
  made = new Map<string, number>();

  receive(link: Link, text: string) {
    const message = JSON.parse(text);
    if (message.type === "sync") return link.push({ type: "board", revision: this.revision, board: this.board, why: null });
    if (message.type !== "change") return;
    const last = this.last.get(link.client);
    if (last && message.seq <= last.seq)
      return link.push({ type: "changed", revision: this.revision, ops: [], by: link.client, ...last, seq: message.seq });
    this.made.set(`${link.client}/${message.seq}`, (this.made.get(`${link.client}/${message.seq}`) ?? 0) + 1);
    const names = new Map<string, string>();
    const [added, done]: [string[], Op[]] = [[], []];
    let board = this.board;
    for (const raw of message.ops as Op[]) {
      let op = raw.op === "add" ? raw : mapOp(raw, (id) => names.get(id) ?? id);
      if (op.op === "add") {
        const ids = new Set(board.parts.map((p) => p.part.id));
        const name = ids.has(op.part.part.id) ? freeId(op.part.part.id, ids) : op.part.part.id;
        names.set(op.part.part.id, name);
        added.push(name);
        op = mapOp(op, () => name);
      }
      const next = applyOps(board, [op]);
      if (canonical(next) !== canonical(board)) done.push(op);
      board = next;
    }
    if (done.length) this.revision++;
    this.board = board;
    this.last.set(link.client, { seq: message.seq, added, refused: [] });
    for (const other of this.links)
      if (other === link) other.push({ type: "changed", revision: this.revision, ops: done, by: link.client, seq: message.seq, added, refused: [] });
      else if (done.length) other.push({ type: "changed", revision: this.revision, ops: done, by: link.client });
  }

  /** As by restoring a version. */
  replace(board: ProjectBoard, why: string | null) {
    this.board = board;
    this.revision++;
    for (const link of this.links) link.push({ type: "board", revision: this.revision, board, why });
  }
}

/** One connection. Nothing moves on it, either way, until it is told to. */
class Link implements Socket {
  onopen = null;
  onmessage: Socket["onmessage"] = null;
  onclose: Socket["onclose"] = null;
  up: string[] = [];
  down: string[] = [];
  open = true;
  constructor(private server: Server, public client: string, public role: string) {
    server.links.push(this);
    const { seq = 0, added = [], refused = [] } = server.last.get(client) ?? {};
    this.push({ type: "hello", you: 1, role, revision: server.revision, board: server.board, seq, added, refused, people: [], writing: {}, project: INFO });
  }
  push(message: object) { this.down.push(JSON.stringify(message)); }
  send(text: string) { if (this.open) this.up.push(text); }
  arrive() { const text = this.up.shift(); if (text !== undefined) this.server.receive(this, text); }
  deliver() { const data = this.down.shift(); if (data !== undefined) this.onmessage?.({ data }); }
  close(code = 1006) {
    if (!this.open) return;
    this.open = false;
    this.server.links = this.server.links.filter((l) => l !== this);
    this.onclose?.({ code });
  }
}

/** A page: the engine and what the bench has on screen, which takes in patches only when it next renders. */
class Page {
  live: LiveBoard;
  link!: Link;
  nodes: PartNodeType[] = [];
  edges: Edge[] = [];
  analysis: Analysis = { type: "op" };
  absorbed = 0;
  heard: (() => void)[] = [];
  stop: () => void;
  constructor(public server: Server, public name: string, role: "editor" | "viewer" = "editor", unsent?: Op[]) {
    this.live = liveBoard({
      board: server.board, revision: server.revision, role, project: INFO, unsent,
      connect: () => (this.link = new Link(server, name, role)), standing: async () => "ok",
    });
    Object.assign(this, boardOf(this.live.fresh()));
    this.live.patchesTo((patch, count) => this.heard.push(() => {
      const to = patchBoard(patch);
      this.nodes = to.nodes(this.nodes);
      this.edges = to.edges(this.edges);
      this.analysis = to.analysis(this.analysis);
      this.absorbed = count;
    }));
    this.stop = this.live.start();
  }
  get drawing() { return drawingOf(this); }
  render() {
    for (let next; (next = this.heard.shift());) next();
    this.live.shows(this.drawing, this.absorbed);
  }
  draw(change: (d: Drawing) => Drawing) {
    const { nodes, edges, analysis } = boardOf(change(this.drawing));
    Object.assign(this, { nodes, edges, analysis });
  }
  /** Changes the screen as it is, which may be behind, and passes that on before anything newer is on it. */
  do(...ops: Op[]) {
    this.draw((d) => applyOps(d, ops));
    this.live.shows(this.drawing, this.absorbed);
  }
}

const settle = (server: Server, pages: Page[]) => {
  for (let quiet = 0; quiet < 3;) {
    const before = JSON.stringify([server.revision, pages.map((p) => [p.link.up.length, p.link.down.length, p.live.state.saving, p.live.state.status])]);
    vi.advanceTimersByTime(100);
    for (const p of pages) {
      while (p.link.up.length) p.link.arrive();
    }
    for (const p of pages) {
      while (p.link.down.length) p.link.deliver();
      p.render();
    }
    const idle = pages.every((p) => !p.live.state.saving && p.live.state.status === "live" && !p.link.up.length && !p.link.down.length);
    quiet = idle && before === JSON.stringify([server.revision, pages.map(() => [0, 0, false, "live"])]) ? quiet + 1 : 0;
    if (vi.getMockedSystemTime()!.getTime() > 3_600_000) throw new Error("never settles");
  }
};
const agree = (server: Server, pages: Page[]) => {
  for (const p of pages) {
    expect(canonical(p.live.state.board), p.name).toBe(canonical(server.board));
    expect(plain(p.drawing), `${p.name}'s screen`).toBe(plain(server.board));
  }
};

let server: Server;
let pages: Page[];
const open = (...names: string[]) => {
  pages = names.map((n) => new Page(server, n));
  settle(server, pages);
  return pages;
};
beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  server = new Server();
  pages = [];
});
afterEach(() => {
  for (const p of pages) p.stop();
  vi.useRealTimers();
});

describe("board operations", () => {
  it("turn any board into any other", () => {
    const a: Drawing = { parts: [resistor("R1"), resistor("R2"), resistor("R3")], wires: [wire("R1.a", "R2.a"), wire("R2.b", "R3.b")], analysis: { type: "op" } };
    const b: Drawing = {
      parts: [{ ...resistor("R1", 5, 40), rotate: 90 }, { part: { id: "R2", type: "capacitor", value: 1e-6 }, x: 0, y: 0, rotate: 0 }, resistor("R4")],
      wires: [wire("R2.a", "R1.a"), wire("R4.a", "R1.b")], analysis: { type: "tran", stop: 1, step: 0.1 },
    };
    expect(plain(applyOps(a, diffBoards(a, b)))).toBe(plain(b));
    expect(plain(applyOps(b, diffBoards(b, a)))).toBe(plain(a));
    expect(diffBoards(a, { ...a, parts: [...a.parts].reverse(), wires: [wire("R2.a", "R1.a"), a.wires[1]] })).toEqual([]);
  });

  it("take a setting off as well as put one on", () => {
    const with_: Drawing = { parts: [{ ...resistor("V1"), part: { id: "V1", type: "sine", value: 1, frequency: 50, rectify: true } }], wires: [], analysis: { type: "op" } };
    const without = { ...with_, parts: [{ ...with_.parts[0], part: { id: "V1", type: "sine", value: 1, frequency: 50 } as const }] };
    const ops = diffBoards(with_, without);
    expect(ops).toEqual([{ op: "set", id: "V1", values: { rectify: null } }]);
    expect(applyOps(with_, ops)).toEqual(without);
  });

  it("rename parts even where two swap names", () => {
    const d: Drawing = { parts: [resistor("R1", 1), resistor("R2", 2)], wires: [wire("R1.a", "R2.b")], analysis: { type: "op" } };
    const swapped = renameParts(d, { R1: "R2", R2: "R1" });
    expect(swapped.parts.map((p) => [p.part.id, "value" in p.part && p.part.value])).toEqual([["R2", 1], ["R1", 2]]);
    expect(swapped.wires).toEqual([wire("R2.a", "R1.b")]);
  });
});

describe("a live board", () => {
  it("shows a change at once, and everyone has it once it is confirmed", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "set", id: "R1", values: { value: 5 } });
    expect(a.live.state.saving).toBe(true);
    expect(a.live.state.board.parts[0]).toEqual(resistor("R1", 5));
    expect(b.live.state.board).toEqual(START);
    settle(server, pages);
    agree(server, [a, b]);
    expect(server.board.parts[0]).toEqual(resistor("R1", 5));
    expect(a.live.state.saving).toBe(false);
  });

  it("gives two parts added at once their own names, also in what still waits to be sent", () => {
    const [a, b] = open("a", "b");
    for (const [p, value] of [[a, 100], [b, 200]] as const) {
      p.do({ op: "add", part: resistor("R2", value, value) });
      vi.advanceTimersByTime(100); // the add is on its way
      p.do({ op: "wire", wire: wire("R2.a", "R1.a") }, { op: "set", id: "R2", values: { value: value + 1 } });
      p.do({ op: "add", part: resistor("R3", value + 2, value) });
      p.do({ op: "wire", wire: wire("R3.b", "R2.b") });
    }
    settle(server, pages);
    agree(server, [a, b]);
    expect(server.board.parts.map((p) => p.part.id).sort()).toEqual(["R1", "R2", "R3", "R4", "R5"]);
    // Each person's wires join their own two parts.
    const value = (id: string) => { const p = server.board.parts.find((q) => q.part.id === id)!.part; return "value" in p ? p.value : 0; };
    const own = server.board.wires.filter((w) => w.from.part !== "R1" && w.to.part !== "R1").map((w) => [value(w.from.part), value(w.to.part)].sort());
    expect(own.sort()).toEqual([[101, 102], [201, 202]]);
  });

  it("means one's own part by its old name until the screen has the new one", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "add", part: resistor("R2", 1) });
    b.do({ op: "add", part: resistor("R2", 2) });
    vi.advanceTimersByTime(100);
    a.link.arrive();
    b.link.arrive();
    b.link.deliver();
    b.link.deliver(); // it is R3 now, but still R2 on the screen
    b.do({ op: "set", id: "R2", values: { value: 50 } });
    settle(server, pages);
    agree(server, [a, b]);
    expect(server.board.parts.slice(1)).toEqual([resistor("R2", 1), resistor("R3", 50)]);
  });

  it("keeps the selection on a part that is given another name", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "add", part: resistor("R2", 1) });
    b.do({ op: "add", part: resistor("R2", 2) });
    b.nodes = b.nodes.map((n) => ({ ...n, selected: n.id === "R2" }));
    vi.advanceTimersByTime(100);
    a.link.arrive();
    b.link.arrive();
    settle(server, pages);
    const selected = b.nodes.filter((n) => n.selected);
    expect(selected.map((n) => [n.id, n.data.part.id, "value" in n.data.part && n.data.part.value])).toEqual([["R3", "R3", 2]]);
  });

  it("sends a change again after a lost connection, and it is made once", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "add", part: resistor("R2") });
    vi.advanceTimersByTime(100);
    a.link.arrive(); // the server has it, but the answer is lost
    a.link.close();
    expect(a.live.state.status).toBe("reconnecting");
    b.do({ op: "set", id: "R1", values: { value: 7 } });
    settle(server, [b]);
    vi.advanceTimersByTime(1000);
    settle(server, pages);
    agree(server, [a, b]);
    expect(server.board.parts.map((p) => p.part.id)).toEqual(["R1", "R2"]);
    expect([...server.made.values()].every((n) => n === 1)).toBe(true);

    a.do({ op: "add", part: resistor("R3") });
    vi.advanceTimersByTime(100);
    a.link.close(); // this time the change itself is lost
    vi.advanceTimersByTime(1000);
    settle(server, pages);
    agree(server, [a, b]);
    expect(server.board.parts).toHaveLength(3);
  });

  it("cannot be changed while the connection is away, and puts the screen right", () => {
    const [a] = open("a");
    a.link.close();
    a.do({ op: "remove", id: "R1" });
    a.render();
    expect(a.drawing.parts).toHaveLength(1);
    a.live.setDoc("aim", "x");
    expect(a.live.state.board.docs.aim).toBe("");
    vi.advanceTimersByTime(1000);
    settle(server, pages);
    agree(server, [a]);
  });

  it("notices a connection that has died without saying so", () => {
    const [a] = open("a");
    const old = a.link;
    a.do({ op: "set", id: "R1", values: { value: 9 } });
    vi.advanceTimersByTime(10_200); // no answer ever comes
    expect(a.live.state.status).toBe("reconnecting");
    vi.advanceTimersByTime(1000);
    expect(a.link).not.toBe(old);
    settle(server, pages);
    agree(server, [a]);
    expect(server.board.parts[0]).toEqual(resistor("R1", 9));
  });

  it("asks for the whole board when it has missed something", () => {
    const [a, b] = open("a", "b");
    b.do({ op: "set", id: "R1", values: { value: 7 } });
    vi.advanceTimersByTime(100);
    b.link.arrive();
    a.link.down = []; // lost on the way
    b.link.deliver();
    b.do({ op: "move", id: "R1", x: 50, y: 0, rotate: 0 });
    settle(server, pages);
    agree(server, [a, b]);
  });

  it("takes a whole board from another route, with what waits here on top, and says why", () => {
    const [a] = open("a");
    a.do({ op: "add", part: resistor("R2", 5) });
    server.replace({ ...START, parts: [resistor("R1", 3), resistor("R2", 4)] }, "Abebe restored “First”.");
    settle(server, pages);
    agree(server, [a]);
    expect(a.live.state.notice).toBe("Abebe restored “First”.");
    expect(server.board.parts.map((p) => p.part.id)).toEqual(["R1", "R2", "R3"]);
  });

  it("puts what a private board had not saved on the live one", () => {
    pages = [new Page(server, "a", "editor", [{ op: "add", part: resistor("R1", 77) }])];
    settle(server, pages);
    agree(server, pages);
    expect(server.board.parts.map((p) => p.part.id)).toEqual(["R1", "R2"]);
  });

  it("lets a viewer change nothing", () => {
    pages = [new Page(server, "v", "viewer")];
    settle(server, pages);
    pages[0].do({ op: "remove", id: "R1" });
    pages[0].live.setDoc("aim", "x");
    settle(server, pages);
    agree(server, pages);
    expect(server.revision).toBe(1);
  });

  it("ends for good when the person is removed", () => {
    const [a] = open("a");
    a.link.close(4403);
    expect(a.live.state).toMatchObject({ status: "ended", reason: "You are no longer a member of this project." });
    vi.advanceTimersByTime(60_000);
    expect(server.links).toHaveLength(0);
  });
});

describe("undo on a live board", () => {
  const value = (id = "R1") => { const p = server.board.parts.find((q) => q.part.id === id)?.part; return p && "value" in p ? p.value : undefined; };
  const press = (p: Page, what: "undo" | "redo") => { p.live[what](); settle(server, pages); };

  it("takes back only one's own work", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "set", id: "R1", values: { value: 5 } });
    settle(server, pages);
    b.do({ op: "add", part: resistor("R2", 6) });
    settle(server, pages);
    press(a, "undo");
    expect(server.board.parts).toEqual([resistor("R1"), resistor("R2", 6)]);
    expect(a.live.state.canUndo).toBe(false);
    press(a, "redo");
    expect(value()).toBe(5);
    press(b, "undo");
    expect(server.board.parts).toEqual([resistor("R1", 5)]);
    agree(server, pages);
  });

  it("skips a step on a part that someone else has changed since, and says so", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "add", part: resistor("R2", 1) });
    a.do({ op: "set", id: "R1", values: { value: 5 } });
    settle(server, pages);
    b.do({ op: "move", id: "R1", x: 90, y: 0, rotate: 0 });
    settle(server, pages);
    press(a, "undo");
    expect(value()).toBe(5);
    expect(a.live.state.notice).toBe("Undo skipped a step: b has changed R1 since.");
    press(a, "undo"); // the step before it is still there to take back
    expect(server.board.parts).toHaveLength(1);
    agree(server, pages);
  });

  it("follows a part to the name the server gave it", () => {
    const [a, b] = open("a", "b");
    a.do({ op: "add", part: resistor("R2", 1) });
    b.do({ op: "add", part: resistor("R2", 2) });
    settle(server, pages);
    expect([value("R2"), value("R3")]).toEqual([1, 2]);
    press(b, "undo");
    expect(server.board.parts).toEqual([resistor("R1"), resistor("R2", 1)]);
    agree(server, pages);
  });

  it("brings a removed part back with its wires, and can go on from there", () => {
    server.board = { ...START, parts: [resistor("R1"), resistor("R2")], wires: [wire("R1.a", "R2.a")] };
    const [a, b] = open("a", "b");
    a.do({ op: "set", id: "R2", values: { value: 8 } });
    a.do({ op: "remove", id: "R2" });
    settle(server, pages);
    press(a, "undo");
    expect(server.board.wires).toEqual([wire("R1.a", "R2.a")]);
    press(a, "undo");
    expect(value("R2")).toBe(1000);
    press(a, "redo");
    press(a, "redo");
    expect(server.board.parts).toHaveLength(1);
    agree(server, [a, b]);
  });

  it("makes a run of typing one step", () => {
    const [a] = open("a");
    for (const n of [4, 47, 470]) {
      a.do({ op: "set", id: "R1", values: { value: n } });
      settle(server, pages);
    }
    a.live.seal();
    a.do({ op: "set", id: "R1", values: { value: 3 } });
    press(a, "undo");
    expect(value()).toBe(470);
    press(a, "undo");
    expect(value()).toBe(1000);
  });
});

/** The same numbers every time for one seed. */
const random = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

it("ends up the same for everyone, whatever they do and however late or often the connection fails", () => {
  for (let seed = 1; seed <= 150; seed++) {
    vi.setSystemTime(0);
    server = new Server();
    const next = random(seed);
    const pick = <T,>(from: T[]) => from[Math.floor(next() * from.length)];
    open("a", "b", "c");
    for (let step = 0; step < 80; step++) {
      const p = pick(pages);
      const { parts, wires } = p.drawing;
      const ids = parts.map((q) => q.part.id);
      const some = pick(ids) ?? "R1";
      const pin = () => `${pick(ids) ?? "R1"}.${pick(["a", "b"])}`;
      const what = next();
      if (what < 0.15) p.do({ op: "add", part: resistor(freeId("R", new Set(ids)), step, step) });
      else if (what < 0.27) p.do({ op: "set", id: some, values: { value: step } });
      else if (what < 0.33) p.do({ op: "move", id: some, x: step, y: 0, rotate: pick([0, 90]) });
      else if (what < 0.38) p.do({ op: "remove", id: some });
      else if (what < 0.46 && ids.length) p.do({ op: "wire", wire: wire(pin(), pin()) });
      else if (what < 0.49 && wires.length) p.do({ op: "unwire", wire: pick(wires) });
      else if (what < 0.52) p.live.setDoc("aim", `${p.name}${step}`);
      else if (what < 0.57) p.live.undo();
      else if (what < 0.6) p.live.redo();
      else if (what < 0.63) p.link.close();
      else if (what < 0.64) server.replace({ ...START, parts: [resistor("R1", step), resistor("R2", step)] }, null);
      else if (what < 0.75) p.link.arrive();
      else if (what < 0.86) p.link.deliver();
      else if (what < 0.93) p.render();
      else vi.advanceTimersByTime(90);
    }
    try {
      settle(server, pages);
      agree(server, pages);
      expect([...server.made.values()].every((n) => n === 1)).toBe(true);
    } catch (e) {
      throw new Error(`seed ${seed}: ${(e as Error).message}`);
    }
    for (const p of pages) p.stop();
  }
});
