// The live board as one page sees it. The server puts everyone's changes in
// order; this keeps the board it last sent (`confirmed`), and on top of it the
// changes made here that it has not confirmed yet, so that they show at once.
//
// One change is on its way at a time, and what is done meanwhile waits. A part
// added here has no settled name until the server gives it one, because someone
// else may be adding another of the same name. Until then it goes by a mark
// ("~1") in everything that waits, and only what is shown has a name.

import { same, type Docs, type Drawing, type PlacedPart, type ProjectBoard } from "./board";
import type { Analysis, Wire } from "./circuit";
import { wireKey } from "./compare";
import { typingIn } from "./history";
import {
  applyOps, diffBoards, differing, freeId, mapAnalysis, mapOp, mapPart, mapWire, renameParts, type Op,
} from "./ops";
import type { ChatMessage, ProjectInfo, Role } from "./projects";

export interface Person {
  /** The number of one open page, and of the person whose it is. */
  id: number;
  user: number;
  name: string;
  role: Role;
  colour: number;
  branch: number;
  selected: string[];
}

export type Status =
  | "connecting"
  | "live"
  /** The connection was lost: the board cannot be changed until it is back. */
  | "reconnecting"
  | "signed-out"
  /** Over for good: removed from the project, or the project is gone. */
  | "ended";

export interface LiveState {
  status: Status;
  /** Why it ended. */
  reason?: string;
  role: Role;
  you: number;
  board: ProjectBoard;
  people: Person[];
  writing: Partial<Record<keyof Docs, { id: number; name: string }>>;
  project: ProjectInfo;
  /** Something to tell the person, for a while. */
  notice?: string;
  /** Changes made here that the server has not confirmed. */
  saving: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

/** A change to the board on screen that was not made there. */
export interface Patch {
  renamed: Record<string, string>;
  ops: Op[];
}

export interface Socket {
  send: (text: string) => void;
  close: () => void;
  onopen: (() => void) | null;
  onmessage: ((event: { data: string }) => void) | null;
  onclose: ((event: { code: number }) => void) | null;
}

interface Hello {
  you: number;
  role: Role;
  revision: number;
  board: ProjectBoard;
  seq: number;
  added: (string | null)[];
  refused: string[];
  people: Person[];
  writing: LiveState["writing"];
  project: ProjectInfo;
}
type Incoming =
  | ({ type: "hello" } & Hello)
  | { type: "changed"; revision: number; ops: Op[]; by: string; seq?: number; added?: (string | null)[]; refused?: string[] }
  | { type: "board"; revision: number; board: ProjectBoard; why: string | null; seq?: number; added?: (string | null)[]; refused?: string[] }
  | { type: "project"; project: ProjectInfo }
  | { type: "people"; people: Person[] }
  | { type: "writing"; writing: LiveState["writing"] }
  | { type: "role"; role: Role }
  | ChatEvent
  | { type: "error"; message: string }
  | { type: "pong" };
/** `rechat`: a message reads otherwise than it did. An admin has hidden it, or shown it again. */
export type ChatEvent = { type: "chat" | "rechat"; message: ChatMessage } | { type: "unchat"; id: number };

/** One thing that a step of undo puts back, or that a redo does again. */
type Change =
  | { kind: "part"; id: string; before?: PlacedPart; after?: PlacedPart }
  | { kind: "wire"; wire: Wire; before: boolean; after: boolean }
  | { kind: "analysis"; before: Analysis; after: Analysis };
interface Step {
  changes: Change[];
  /** How many times others had changed things when this was done. */
  at: number;
  /** The field being typed in: further changes to it join this step. */
  typing?: string;
}

const STEPS = 100;
const SEND_AFTER = 80; // ms, so that a run of typing is a few changes and not one a letter
const ANSWER_WITHIN = 10_000;
const PING_EVERY = 15_000;
const NOTICE_FOR = 10_000;
const LARGEST = 60_000; // bytes in one change; the server takes 64 KB
const SIGNED_OUT = 4401, REMOVED = 4403, DELETED = 4404;

const mapChange = (c: Change, to: (id: string) => string): Change =>
  c.kind === "part" ? { ...c, id: to(c.id), before: c.before && mapPart(c.before, to), after: c.after && mapPart(c.after, to) }
    : c.kind === "wire" ? { ...c, wire: mapWire(c.wire, to) }
      : { ...c, before: mapAnalysis(c.before, to), after: mapAnalysis(c.after, to) };
const keyOf = (c: Change) => (c.kind === "part" ? `part:${c.id}` : c.kind === "wire" ? `wire:${wireKey(c.wire)}` : "analysis");
const nameOf = (c: Change) => (c.kind === "part" ? c.id : c.kind === "wire" ? `the wire from ${c.wire.from.part} to ${c.wire.to.part}` : "the analysis");

export interface LiveOptions {
  board: ProjectBoard;
  revision: number;
  role: Role;
  project: ProjectInfo;
  /** What this page had not saved when it came over from saving by itself. */
  unsent?: Op[];
  connect: () => Socket;
  /** Asked when a connection is refused, which a browser gives no reason for. */
  standing: () => Promise<"ok" | "signed-out" | "gone">;
}

export function liveBoard({ board, revision, role, project, unsent = [], connect, standing }: LiveOptions) {
  let confirmed = { revision, board };
  let inflight: { seq: number; ops: Op[]; sent: Op[] } | undefined;
  let waiting: Op[] = [];
  let seq = 0;
  /** The name each mark is to have if it is free, and the one it has on screen. */
  const wanted = new Map<string, string>();
  let names = new Map<string, string>();
  let marks = 0;

  let past: Step[] = [];
  let future: Step[] = [];
  /** When each thing was last changed by someone else, and by whom. */
  const touched = new Map<string, { at: number; by?: string }>();
  let clock = 0;

  // The board on screen, which hears of patches a moment after they are made.
  let mirror: Drawing = board;
  let expected: Drawing = board;
  let taken = 0;
  let patches: Patch[] = [];
  let onPatch: ((patch: Patch, count: number) => void) | undefined;

  let state: LiveState = {
    status: "connecting", role, you: 0, board, people: [], writing: {}, project, saving: false, canUndo: false, canRedo: false,
  };
  const listeners = new Set<() => void>();
  const chatListeners = new Set<(event: ChatEvent) => void>();
  let settled: (() => void)[] = [];
  let selected: string[] = [];
  /** Fields left, whose last words are still on their way. */
  const leaving = new Set<keyof Docs>();

  let socket: Socket | undefined;
  let closed = false;
  let tries = 0;
  let sendTimer: ReturnType<typeof setTimeout> | undefined;
  let answerTimer: ReturnType<typeof setTimeout> | undefined;
  let retryTimer: ReturnType<typeof setTimeout> | undefined;
  let noticeTimer: ReturnType<typeof setTimeout> | undefined;
  let pingTimer: ReturnType<typeof setInterval> | undefined;

  const shownName = (id: string) => names.get(id) ?? id;
  const pending = () => !!inflight || waiting.length > 0;
  const mayEdit = () => state.status === "live" && state.role !== "viewer";

  function tell(change: Partial<LiveState>) {
    if (change.notice) {
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => tell({ notice: undefined }), NOTICE_FOR);
    }
    state = { ...state, ...change, saving: pending(), canUndo: past.length > 0, canRedo: future.length > 0 };
    for (const listener of [...listeners]) listener();
    if (!pending()) {
      for (const done of settled) done();
      settled = [];
    }
  }

  /** The confirmed board with what is not confirmed on top, and the names that new parts have on it. */
  function replay() {
    let now = confirmed.board;
    const given = new Map<string, string>();
    for (const op of [...(inflight?.ops ?? []), ...waiting]) {
      if (op.op === "add") {
        const mark = op.part.part.id;
        const ids = new Set(now.parts.map((p) => p.part.id));
        const name = wanted.get(mark)!;
        given.set(mark, ids.has(name) ? freeId(name, ids) : name);
      }
      now = applyOps(now, [mapOp(op, (id) => given.get(id) ?? id)]);
    }
    return { now, given };
  }

  /** Works out the board again and passes on whatever the screen does not have. `settledAs`: names just given by the server. */
  function update(change: Partial<LiveState> = {}, settledAs = new Map<string, string>()) {
    const { now, given } = replay();
    const renamed: Record<string, string> = {};
    for (const [mark, old] of names) {
      const name = settledAs.get(mark) || given.get(mark);
      if (name && name !== old) renamed[old] = name;
    }
    names = given;
    for (const [mark, name] of given) wanted.set(mark, name);
    const ops = diffBoards(renameParts(expected, renamed), now).filter((op) => op.op !== "doc");
    if (ops.length || Object.keys(renamed).length) {
      const patch = { renamed, ops };
      patches.push(patch);
      onPatch?.(patch, taken + patches.length);
    }
    expected = now;
    tell({ ...change, board: now });
  }

  const applyPatch = (d: Drawing, { renamed, ops }: Patch) => applyOps(renameParts(d, renamed), ops);

  /** Puts changes made here in the queue, under marks for the parts that have no settled name. */
  function enqueue(ops: Op[], again = false) {
    const known = new Map([...names].map(([mark, name]) => [name, mark]));
    const to = (id: string) => known.get(id) ?? id;
    for (const op of ops) {
      if (op.op === "add") {
        const [name, mark] = [op.part.part.id, `~${++marks}`];
        known.set(name, mark);
        wanted.set(mark, name);
        // An undo that brings a part back brings back the one that the other steps are about.
        if (again) mapSteps((id) => (id === name ? mark : id));
      }
      const marked = mapOp(op, to);
      if (op.op === "remove") known.delete(op.id);
      const last = waiting.at(-1);
      // A run of typing or moving is only as good as its last.
      if (last?.op === "doc" && marked.op === "doc" && last.field === marked.field) waiting[waiting.length - 1] = marked;
      else if (last?.op === "analysis" && marked.op === "analysis") waiting[waiting.length - 1] = marked;
      else if (last?.op === "move" && marked.op === "move" && last.id === marked.id) waiting[waiting.length - 1] = marked;
      else if (last?.op === "set" && marked.op === "set" && last.id === marked.id)
        waiting[waiting.length - 1] = { ...last, values: { ...last.values, ...marked.values } };
      else waiting.push(marked);
    }
    clearTimeout(sendTimer);
    sendTimer = setTimeout(send, SEND_AFTER);
  }

  const mapSteps = (to: (id: string) => string) => {
    for (const step of [...past, ...future]) step.changes = step.changes.map((c) => mapChange(c, to));
  };

  /** The steps' own record of what a change made here did. */
  function remember(before: Drawing, after: Drawing, typing?: string) {
    const known = new Map([...names].map(([mark, name]) => [name, mark]));
    const part = (d: Drawing, id: string) => d.parts.find((p) => p.part.id === id);
    const changes = differing(before, after).map((key): Change => {
      if (key === "analysis") return { kind: "analysis", before: before.analysis, after: after.analysis };
      if (key.startsWith("part:")) return { kind: "part", id: key.slice(5), before: part(before, key.slice(5)), after: part(after, key.slice(5)) };
      const find = (d: Drawing) => d.wires.find((w) => `wire:${wireKey(w)}` === key);
      return { kind: "wire", wire: (find(before) ?? find(after))!, before: !!find(before), after: !!find(after) };
    }).map((c) => mapChange(c, (id) => known.get(id) ?? id));
    if (!changes.length) return;
    future = [];
    const last = past.at(-1);
    if (typing && last?.typing === typing && last.at === clock) {
      const joined = changes.map((c) => {
        const first = last.changes.find((l) => l.kind === c.kind && keyOf(l) === keyOf(c));
        return first ? { ...c, before: first.before } as Change : c;
      });
      // Typed back to where it began: there is no step left.
      if (joined.every((c) => same(c.before ?? null, c.after ?? null))) past.pop();
      else last.changes = joined;
      return;
    }
    past = [...past, { changes, at: clock, typing }].slice(-STEPS);
  }

  const seal = () => {
    const last = past.at(-1);
    if (last) last.typing = undefined;
  };

  function travel(word: "Undo" | "Redo") {
    if (!mayEdit()) return;
    const [from, side] = word === "Undo" ? [past, "before" as const] : [future, "after" as const];
    const step = from.pop();
    if (!step) return;
    const changes = step.changes.map((c) => mapChange(c, shownName));
    const theirs = changes.find((c) => (touched.get(keyOf(c))?.at ?? 0) > step.at);
    if (theirs) {
      const by = touched.get(keyOf(theirs))!.by;
      return tell({ notice: `${word} skipped a step: ${by ? `${by} has changed ${nameOf(theirs)}` : `${nameOf(theirs)} was changed`} since.` });
    }
    const now = state.board;
    let parts = now.parts;
    let wires = now.wires;
    let analysis = now.analysis;
    for (const c of changes) {
      if (c.kind === "analysis") analysis = c[side];
      else if (c.kind === "wire") {
        wires = wires.filter((w) => wireKey(w) !== wireKey(c.wire));
        if (c[side]) wires = [...wires, c.wire];
      } else {
        const was = c[side];
        parts = !was ? parts.filter((p) => p.part.id !== c.id)
          : parts.some((p) => p.part.id === c.id) ? parts.map((p) => (p.part.id === c.id ? was : p)) : [...parts, was];
      }
    }
    // A wire someone else's removal took an end from cannot come back.
    const there = new Set(parts.map((p) => p.part.id));
    const ops = diffBoards({ parts: now.parts, wires: now.wires, analysis: now.analysis },
      { parts, wires: wires.filter((w) => there.has(w.from.part) && there.has(w.to.part)), analysis });
    if (!ops.length) return tell({ notice: `${word} skipped a step: there is nothing left of it to change.` });
    step.at = clock;
    step.typing = undefined;
    seal();
    (word === "Undo" ? future : past).push(step);
    enqueue(ops, true);
    update({ notice: undefined });
  }

  // ---- Sending ----

  function post(message: object) {
    if (state.status === "live") socket?.send(JSON.stringify(message));
  }

  function send() {
    if (state.status !== "live" || inflight || !waiting.length) return;
    let [count, size] = [0, 0];
    while (count < waiting.length && count < 500) {
      size += new TextEncoder().encode(JSON.stringify(waiting[count])).length + 1;
      if (count && size > LARGEST) break;
      count++;
    }
    const ops = waiting.slice(0, count);
    waiting = waiting.slice(count);
    inflight = { seq: ++seq, ops, sent: ops.map((op) => mapOp(op, shownName)) };
    dispatch();
  }

  function dispatch() {
    post({ type: "change", seq: inflight!.seq, ops: inflight!.sent });
    clearTimeout(answerTimer);
    // No answer: the connection may be dead without having said so.
    answerTimer = setTimeout(lost, ANSWER_WITHIN);
  }

  /** Takes the server's answer about the change on its way. Returns the names it gave. */
  function confirm(added: (string | null)[]): Map<string, string> {
    const given = new Map<string, string>();
    let n = 0;
    for (const op of inflight!.ops) if (op.op === "add") given.set(op.part.part.id, added[n++] ?? "");
    inflight = undefined;
    clearTimeout(answerTimer);
    if (given.size) {
      const to = (id: string) => given.get(id) ?? id;
      // What was still to be done to a part that was refused goes with it.
      waiting = waiting.map((op) => mapOp(op, to)).filter((op) =>
        !(("id" in op && op.id === "") || ("wire" in op && (op.wire.from.part === "" || op.wire.to.part === ""))));
      mapSteps(to);
      for (const mark of given.keys()) wanted.delete(mark);
    }
    return given;
  }

  function release() {
    for (const field of [...leaving]) {
      if ([...(inflight?.ops ?? []), ...waiting].some((op) => op.op === "doc" && op.field === field)) continue;
      leaving.delete(field);
      post({ type: "leave", field });
    }
  }

  // ---- Receiving ----

  const touch = (keys: string[], by?: string) => {
    if (!keys.length) return;
    clock++;
    for (const key of keys) touched.set(key, { at: clock, by });
  };

  /** Takes a whole board from the server, with what of this page's is in it already. */
  function replace(next: { revision: number; board: ProjectBoard }, answer: { added: (string | null)[] } | undefined) {
    const mine = inflight;
    const given = answer && mine ? confirm(answer.added) : new Map<string, string>();
    // What differs from the last board, other than by what was done here, was done by others.
    const own = mine && answer ? applyOps(confirmed.board, mine.ops.map((op) => mapOp(op, (id) => given.get(id) ?? id))) : confirmed.board;
    touch(differing(own, next.board));
    confirmed = next;
    return given;
  }

  function receive(message: Incoming) {
    switch (message.type) {
      case "hello": {
        const { you, role, people, writing, project } = message;
        const first = state.status === "connecting";
        tries = 0;
        const answered = !!inflight && message.seq >= inflight.seq;
        const given = replace({ revision: message.revision, board: message.board }, answered ? message : undefined);
        const refused = answered && message.refused.length ? message.refused.join(" ") : undefined;
        state = { ...state, status: "live" };
        if (first && unsent.length) enqueue(unsent);
        update({ you, role, people, writing, project, notice: refused ?? state.notice, reason: undefined }, given);
        if (selected.length) post({ type: "select", parts: selected });
        if (inflight) dispatch();
        else send();
        release();
        return;
      }
      case "changed":
      case "board": {
        const mine = !!inflight && message.seq === inflight.seq;
        const notice = mine && message.refused?.length ? { notice: message.refused.join(" ") } : {};
        let given = new Map<string, string>();
        if (message.type === "board") {
          if (message.revision < confirmed.revision) return;
          given = replace({ revision: message.revision, board: message.board }, mine ? { added: message.added ?? [] } : undefined);
          if (message.why) Object.assign(notice, { notice: message.why });
        } else {
          if (message.ops.length && message.revision > confirmed.revision + 1) return post({ type: "sync" }); // something was missed
          if (mine) given = confirm(message.added ?? []);
          if (message.revision === confirmed.revision + 1) {
            const next = applyOps(confirmed.board, message.ops);
            if (!mine) touch(differing(confirmed.board, next), message.by);
            confirmed = { revision: message.revision, board: next };
          }
        }
        update(notice, given);
        send();
        release();
        return;
      }
      case "people": return tell({ people: message.people });
      case "writing": return tell({ writing: message.writing });
      case "project": return tell({ project: message.project });
      case "role":
        if (message.role === "viewer") waiting = [];
        return update({ role: message.role, notice: `You are now ${message.role === "editor" ? "an editor" : "a viewer"} of this project.` });
      case "chat":
      case "unchat":
      case "rechat":
        for (const listener of chatListeners) listener(message);
        return;
      case "error": return tell({ notice: message.message });
      case "pong": return;
    }
  }

  // ---- The connection ----

  let heard = 0;
  function open() {
    clearTimeout(retryTimer);
    if (closed) return;
    const mine = connect();
    socket = mine;
    mine.onmessage = ({ data }) => {
      if (socket !== mine) return;
      heard = Date.now();
      receive(JSON.parse(data) as Incoming);
    };
    mine.onclose = ({ code }) => {
      if (socket !== mine) return;
      if (code === REMOVED || code === DELETED) return end(code === REMOVED ? "You are no longer a member of this project." : "This project was deleted.");
      const refused = code === SIGNED_OUT || !heard;
      drop();
      // Refused, or signed out: a new password gives this browser a new session, so it is worth asking.
      if (refused || tries > 1) void standing().then((now) => {
        if (closed || state.status !== "reconnecting") return;
        if (now === "gone") end("This project does not exist any more, or you are no longer a member of it.");
        else if (now === "signed-out") {
          clearTimeout(retryTimer);
          tell({ status: "signed-out" });
        }
      }, () => {});
    };
    clearInterval(pingTimer);
    heard = 0;
    pingTimer = setInterval(() => {
      if (state.status !== "live") return;
      if (Date.now() - heard > PING_EVERY + ANSWER_WITHIN) lost();
      else post({ type: "ping" });
    }, PING_EVERY);
  }

  /** The connection is gone: the board waits, and another is tried soon. */
  function drop() {
    socket = undefined;
    clearInterval(pingTimer);
    clearTimeout(answerTimer);
    clearTimeout(retryTimer);
    retryTimer = setTimeout(open, Math.min(5000, 250 * 2 ** tries++) * (0.75 + Math.random() / 2));
    update({ status: "reconnecting", people: [], writing: {} });
  }

  function lost() {
    const old = socket;
    drop();
    old?.close();
  }

  function end(reason: string) {
    socket = undefined;
    clearTimeout(retryTimer);
    clearInterval(pingTimer);
    clearTimeout(answerTimer);
    inflight = undefined;
    waiting = [];
    update({ status: "ended", reason, people: [], writing: {} });
  }

  return {
    // ---- For the page ----
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    get state() { return state; },
    onChat(listener: (event: ChatEvent) => void) {
      chatListeners.add(listener);
      return () => void chatListeners.delete(listener);
    },
    /** Connects. The returned function leaves, once what was done here has been sent. */
    start() {
      closed = false;
      open();
      const gone = () => { if (state.status === "live") lost(); };
      const back = () => { if (state.status === "reconnecting") { tries = 0; open(); } };
      if (typeof window !== "undefined") {
        window.addEventListener("offline", gone);
        window.addEventListener("online", back);
      }
      return () => {
        if (typeof window !== "undefined") {
          window.removeEventListener("offline", gone);
          window.removeEventListener("online", back);
        }
        const leave = () => {
          closed = true;
          const old = socket;
          socket = undefined;
          for (const timer of [sendTimer, answerTimer, retryTimer, noticeTimer]) clearTimeout(timer);
          clearInterval(pingTimer);
          old?.close();
        };
        if (!pending() || state.status !== "live") return leave();
        clearTimeout(sendTimer);
        send();
        void this.flush().then(leave);
      };
    },
    /** Tries again after signing in. */
    retry() {
      if (state.status !== "signed-out") return;
      tries = 0;
      tell({ status: "reconnecting" });
      open();
    },
    /** True once the server has everything done here. */
    async flush(): Promise<boolean> {
      if (!pending()) return state.status === "live";
      clearTimeout(sendTimer);
      send();
      const done = new Promise<void>((resolve) => settled.push(resolve));
      await Promise.race([done, new Promise((resolve) => setTimeout(resolve, 8000))]);
      return !pending() && state.status === "live";
    },
    setProject(project: ProjectInfo) { tell({ project }); },
    say(notice: string) { tell({ notice }); },

    // ---- For the bench ----
    /** Hands over each patch, starting with those the bench has not taken. */
    patchesTo(listener: (patch: Patch, count: number) => void) {
      onPatch = listener;
      patches.forEach((patch, i) => listener(patch, taken + i + 1));
      return () => { if (onPatch === listener) onPatch = undefined; };
    },
    get taken() { return taken; },
    /** The board as a bench that starts now is to show it. */
    fresh() {
      mirror = expected;
      taken += patches.length;
      patches = [];
      return mirror;
    },
    /** What the bench shows now, with the first `count` patches in it. */
    shows(drawing: Drawing, count: number) {
      const known = patches.slice(0, count - taken).reduce(applyPatch, mirror);
      patches = patches.slice(count - taken);
      taken = count;
      mirror = drawing;
      expected = patches.reduce(applyPatch, drawing);
      let ops = diffBoards(known, drawing);
      const typing = ops.length ? typingIn(known, drawing) : undefined;
      for (const { renamed } of patches) ops = ops.map((op) => mapOp(op, (id) => renamed[id] ?? id));
      if (!ops.length && same(expected, state.board)) return;
      if (ops.length && mayEdit()) {
        const before = state.board;
        enqueue(ops);
        const { now, given } = replay();
        names = given;
        remember(before, now, typing);
      }
      update(); // and puts right whatever the board on screen should not have
    },
    seal,
    undo: () => travel("Undo"),
    redo: () => travel("Redo"),
    select(parts: string[]) {
      if (same(parts, selected)) return;
      selected = parts;
      post({ type: "select", parts });
    },

    // ---- For the documentation ----
    write(field: keyof Docs) {
      leaving.delete(field);
      post({ type: "write", field });
    },
    leave(field: keyof Docs) {
      leaving.add(field);
      release();
    },
    setDoc(field: keyof Docs, text: string | null) {
      if (!mayEdit()) return;
      enqueue([{ op: "doc", field, text }]);
      update();
    },
  };
}

export type LiveBoard = ReturnType<typeof liveBoard>;
