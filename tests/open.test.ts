// The open lab's logic: undo and redo, saved boards, autosave and comparing.
import { describe, expect, it, vi } from "vitest";
import { autosaver, type SaveState } from "../src/core/autosave";
import { canonical, circuitOf, emptyDrawing, noDocs, same, type Drawing } from "../src/core/board";
import type { Circuit, SimulationResult } from "../src/core/circuit";
import { compareBoards, compareReadings } from "../src/core/compare";
import { begin, record, redo, seal, typingIn, undo } from "../src/core/history";
import { saveDraft } from "../src/core/projects";
import { ApiError } from "../src/core/simulate";
import { boardOf, drawingOf } from "../src/ui/bench/flow";
import { partsList } from "../src/ui/projects/Documentation";
import { parseRoute } from "../src/ui/route";

const board: Drawing = {
  parts: [
    { part: { id: "V1", type: "vsource", value: 5 }, x: 40, y: 40, rotate: 270 },
    { part: { id: "R1", type: "resistor", value: 1000 }, x: 160, y: 40, rotate: 0 },
    { part: { id: "VM1", type: "voltmeter" }, x: 280, y: 40, rotate: 90 },
    { part: { id: "GND1", type: "ground" }, x: 40, y: 160, rotate: 0 },
  ],
  wires: [
    { from: { part: "V1", terminal: "+" }, to: { part: "R1", terminal: "a" } },
    { from: { part: "R1", terminal: "b" }, to: { part: "V1", terminal: "-" } },
    { from: { part: "GND1", terminal: "gnd" }, to: { part: "V1", terminal: "-" } },
  ],
  analysis: { type: "op" },
};
const withPart = (id: string, change: object): Drawing => ({
  ...board,
  parts: board.parts.map((p) => (p.part.id === id ? { ...p, part: { ...p.part, ...change } as typeof p.part } : p)),
});

it("has addresses for the open lab and projects", () => {
  expect(parseRoute("#/open", false)).toEqual({ page: "open" });
  expect(parseRoute("#/projects", false)).toEqual({ page: "projects" });
  expect(parseRoute("#/projects/12", false)).toEqual({ page: "projects", project: 12 });
  for (const bad of ["#/projects/0", "#/projects/abc", "#/projects/1e3"]) expect(parseRoute(bad, false)).toEqual({ page: "projects" });
});

describe("a saved board", () => {
  it("comes back from the bench unchanged", () => {
    expect(drawingOf(boardOf(board))).toEqual(board);
    expect(drawingOf(boardOf(emptyDrawing))).toEqual(emptyDrawing);
  });

  it("holds nothing of React Flow's", () => {
    const { nodes, edges, analysis } = boardOf(board);
    const busy = nodes.map((n) => ({ ...n, selected: true, measured: { width: 60, height: 60 } }));
    expect(drawingOf({ nodes: busy, edges, analysis })).toEqual(board);
  });

  it("does not mind the order of keys", () => {
    expect(canonical({ b: 1, a: [{ d: 2, c: 3 }] })).toBe('{"a":[{"c":3,"d":2}],"b":1}');
    expect(same(board, JSON.parse(canonical(board)))).toBe(true);
  });

  it("lists its parts for the documentation", () => {
    expect(partsList(board.parts)).toBe("- V1: DC source, 5 V\n- R1: Resistor, 1 kΩ\n- VM1: Voltmeter\n- GND1: Ground");
  });
});

describe("undo and redo", () => {
  const moved = { ...board, parts: board.parts.map((p) => ({ ...p, x: p.x + 10 })) };

  it("steps back and forward, and a new change drops what was undone", () => {
    let h = record(record(begin(emptyDrawing), board), moved);
    expect(record(h, structuredClone(moved))).toBe(h); // nothing changed
    h = undo(h);
    expect(h.present).toEqual(board);
    h = undo(h);
    expect(h.present).toEqual(emptyDrawing);
    expect(undo(h)).toBe(h);
    h = redo(h);
    expect(h.present).toEqual(board);
    h = record(h, withPart("R1", { value: 2 }));
    expect(redo(h)).toBe(h);
    expect(undo(h).present).toEqual(board);
  });

  it("takes typing in one field as one step, until the field is left", () => {
    let h = begin(board);
    for (const value of [4, 47, 470, 4700]) {
      const next = withPart("R1", { value });
      h = record(h, next, typingIn(h.present, next));
    }
    expect(h.past).toHaveLength(1);
    expect(undo(h).present).toEqual(board);
    h = seal(h);
    const next = withPart("R1", { value: 47 });
    h = record(h, next, typingIn(h.present, next));
    expect(h.past).toHaveLength(2);
  });

  it("drops the step when the typing comes back to where it began", () => {
    let h = begin(board);
    for (const value of [100, 1000]) {
      const next = withPart("R1", { value });
      h = record(h, next, typingIn(h.present, next));
    }
    expect(h.past).toHaveLength(0);
  });

  it("knows typing from other changes", () => {
    expect(typingIn(board, withPart("R1", { value: 2 }))).toBe("R1.value");
    expect(typingIn(board, withPart("V1", { value: 2 }))).toBe("V1.value");
    expect(typingIn(board, moved)).toBeUndefined();
    expect(typingIn(board, { ...board, wires: [] })).toBeUndefined();
    const tran: Drawing = { ...board, analysis: { type: "tran", stop: 1, step: 0.01 } };
    expect(typingIn(board, tran)).toBeUndefined(); // another kind of analysis
    expect(typingIn(tran, { ...tran, analysis: { type: "tran", stop: 2, step: 0.01 } })).toBe("analysis.stop");
  });
});

describe("autosave", () => {
  function make(save: (content: string, revision: number) => Promise<number>) {
    const states: SaveState[] = [];
    const saver = autosaver({ initial: "a", revision: 1, save, onState: (s) => states.push(s), delay: 100, retry: 1000 });
    return { saver, last: () => states.at(-1) };
  }
  const later = (ms: number) => vi.advanceTimersByTimeAsync(ms);
  const timed = (test: () => Promise<void>) => async () => {
    vi.useFakeTimers();
    try {
      await test();
    } finally {
      vi.useRealTimers();
    }
  };

  it("saves once, shortly after the last change, naming its revision", timed(async () => {
    const save = vi.fn(async (_: string, revision: number) => revision + 1);
    const { saver, last } = make(save);
    saver.change("b");
    await later(50);
    saver.change("c");
    expect(last()).toEqual({ status: "saving" });
    await later(100);
    expect(save.mock.calls).toEqual([["c", 1]]);
    expect(last()).toEqual({ status: "saved" });
    saver.change("c"); // nothing new
    await later(200);
    expect(save).toHaveBeenCalledTimes(1);
    saver.change("d");
    await later(100);
    expect(save.mock.calls[1]).toEqual(["d", 2]);
  }));

  it("sends one request at a time, and then what came meanwhile", timed(async () => {
    let answer: (revision: number) => void = () => {};
    const save = vi.fn((_: string, __: number) => new Promise<number>((done) => { answer = done; }));
    const { saver } = make(save);
    saver.change("b");
    await later(100);
    saver.change("c");
    await later(500);
    expect(save).toHaveBeenCalledTimes(1);
    answer(2);
    await later(0);
    expect(save.mock.calls[1]).toEqual(["c", 2]);
    answer(3);
    expect(await saver.flush()).toBe(true);
    expect(saver.revision).toBe(3);
  }));

  it("stops at a conflict, so that the other tab is not overwritten", timed(async () => {
    const save = vi.fn(async (): Promise<number> => { throw new ApiError("changed", 409); });
    const { saver, last } = make(save);
    saver.change("b");
    await later(100);
    expect(last()).toEqual({ status: "conflict" });
    saver.change("c");
    await later(10_000);
    expect(await saver.flush()).toBe(false);
    expect(save).toHaveBeenCalledTimes(1);
  }));

  it("says why it failed, and tries again only if that may help", timed(async () => {
    let failure: Error | undefined = new TypeError("offline");
    const save = vi.fn(async (_: string, revision: number) => {
      if (failure) throw failure;
      return revision + 1;
    });
    const { saver, last } = make(save);
    saver.change("b");
    await later(100);
    expect(last()).toEqual({ status: "failed", message: "The server could not be reached.", code: 0 });
    failure = undefined;
    await later(1000);
    expect(last()).toEqual({ status: "saved" });

    failure = new ApiError("R1 value: too small", 422);
    saver.change("c");
    await later(100);
    expect(last()).toEqual({ status: "failed", message: "R1 value: too small", code: 422 });
    await later(5000);
    expect(save).toHaveBeenCalledTimes(3);
    expect(saver.unsaved).toBe(true);
  }));
});

describe("a value the server refuses as too small", () => {
  async function refused(part: object, type: string, key: string, least: string) {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({
      detail: [{ loc: ["body", "board", "parts", 0, "part", type, key], msg: `Input should be greater than or equal to ${least}` }],
    }), { status: 422 }));
    try {
      await saveDraft(1, 1, 1, { parts: [{ part: part as never, x: 0, y: 0, rotate: 0 }], wires: [], analysis: { type: "op" }, docs: noDocs });
    } catch (e) {
      return (e as Error).message;
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it.each([
    [{ id: "R1", type: "resistor", value: 0 }, "value", "0.001", "R1: the resistance should be at least 1 mΩ"],
    [{ id: "C2", type: "capacitor", value: 0 }, "value", "1e-15", "C2: the capacitance should be at least 1 fF"],
    [{ id: "L1", type: "inductor", value: 0 }, "value", "1e-12", "L1: the inductance should be at least 1 pH"],
    [{ id: "VSQ1", type: "square", value: 1, frequency: 1, duty: 0 }, "duty", "1", "VSQ1: the duty cycle should be at least 1 %"],
  ])("is said in plain words: %o", async (part, key, least, words) => {
    expect(await refused(part, part.type, key, least)).toBe(words);
  });
});

describe("other values the server refuses on saving", () => {
  async function refused(loc: (string | number)[], msg: string, parts: object[] = [], analysis: object = { type: "op" }) {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ detail: [{ loc: ["body", "board", ...loc], msg }] }), { status: 422 }));
    try {
      const board = { parts: parts.map((part) => ({ part, x: 0, y: 0, rotate: 0 })), wires: [], analysis, docs: noDocs };
      await saveDraft(1, 1, 1, board as never);
    } catch (e) {
      return (e as Error).message;
    } finally {
      vi.unstubAllGlobals();
    }
  }
  const above = (most: string) => `Input should be less than or equal to ${most}`;

  it.each([
    [{ id: "R1", type: "resistor" }, "value", above("1000000000000"), "R1: the resistance should be at most 1000 GΩ"],
    [{ id: "C1", type: "capacitor" }, "value", above("10"), "C1: the capacitance should be at most 10 F"],
    [{ id: "VST1", type: "step" }, "value", above("1000000"), "VST1: the final voltage should be at most 1 MV"],
    [{ id: "VSQ1", type: "square" }, "duty", above("99"), "VSQ1: the duty cycle should be at most 99 %"],
    [{ id: "VS1", type: "sine" }, "offset", "Input should be greater than or equal to -1000000", "VS1: the offset should be at least -1 MV"],
  ])("says a value that is too large plainly: %o", async (part, key, msg, words) => {
    expect(await refused(["parts", 0, "part", part.type, key], msg, [part])).toBe(words);
  });

  it("says the same of analysis settings", async () => {
    const ac = (points: number) => ({ type: "ac", source: "", start: 1, stop: 10, points });
    const whole = "Input should be a valid integer";
    expect(await refused(["analysis", "ac", "points"], whole, [], ac(1e21))).toBe("The number of points is too large");
    expect(await refused(["analysis", "ac", "points"], whole, [], ac(2.5))).toBe("The number of points should be a whole number");
    expect(await refused(["analysis", "tran", "stop"], above("100000"))).toBe("The stop time should be at most 100 ks");
    expect(await refused(["analysis", "ac", "start"], "Input should be greater than or equal to 0.001")).toBe("The start frequency should be at least 1 mHz");
  });
});

describe("compare", () => {
  const after: Drawing = {
    parts: [
      board.parts[0],
      { ...board.parts[1], part: { id: "R1", type: "resistor", value: 2200 }, x: 999 },
      board.parts[3],
      { part: { id: "R2", type: "resistor", value: 100 }, x: 0, y: 0, rotate: 0 },
    ],
    wires: [
      { from: { part: "R1", terminal: "a" }, to: { part: "V1", terminal: "+" } }, // the same wire, drawn the other way
      { from: { part: "R1", terminal: "b" }, to: { part: "R2", terminal: "a" } },
      { from: { part: "R2", terminal: "b" }, to: { part: "V1", terminal: "-" } },
      { from: { part: "GND1", terminal: "gnd" }, to: { part: "V1", terminal: "-" } },
    ],
    analysis: { type: "op" },
  };

  it("lists parts, values and wires, and not where things sit", () => {
    const changes = compareBoards(board, after);
    expect(changes.added.map((p) => p.id)).toEqual(["R2"]);
    expect(changes.removed.map((p) => p.id)).toEqual(["VM1"]);
    expect(changes.changed).toEqual([{ id: "R1", what: "resistance", before: "1 kΩ", after: "2.2 kΩ" }]);
    expect(changes.wiresAdded).toEqual(["R1’s right end to R2’s left end", "R2’s right end to V1’s − end"]);
    expect(changes.wiresRemoved).toEqual(["R1’s right end to V1’s − end"]);
    expect(compareBoards(board, structuredClone(board))).toEqual({ added: [], removed: [], changed: [], wiresAdded: [], wiresRemoved: [] });
  });

  it("notices another analysis, and a part of another kind under an old name", () => {
    const other = { ...withPart("R1", { type: "capacitor" }), analysis: { type: "tran", stop: 1, step: 0.01 } } as Drawing;
    const changes = compareBoards(board, other);
    expect(changes.added.map((p) => p.type)).toEqual(["capacitor"]);
    expect(changes.removed.map((p) => p.type)).toEqual(["resistor"]);
    expect(changes.changed[0]).toMatchObject({ what: "analysis", before: "DC" });
  });

  // Stands in for /api/simulate: the readings must be whatever it answers.
  const answer = (volts: number): SimulationResult => ({
    type: "op", nodes: {}, currents: { "R1.a": 0.001, "R2.a": 0.001, "V1.+": -0.001 },
    terminals: { "V1.+": 5, "V1.-": 0, "R1.a": volts, "R1.b": 0, "VM1.+": volts, "VM1.-": 0, "R2.a": 1, "R2.b": 0 },
  });

  it("takes changed readings from the simulator, one board at a time", async () => {
    const asked: Circuit[] = [];
    const readings = await compareReadings(board, after, async (circuit) => {
      asked.push(circuit);
      return answer(asked.length === 1 ? 5 : 3);
    });
    expect(asked).toEqual([circuitOf(board), circuitOf(after)]);
    expect(readings.failures).toEqual([]);
    expect(readings.rows.find((r) => r.id === "R1")).toEqual({ id: "R1", before: "5 V, 1 mA", after: "3 V, 1 mA" });
    expect(readings.rows.find((r) => r.id === "VM1")).toEqual({ id: "VM1", before: "5 V", after: undefined });
    expect(readings.unchanged).toBe(1); // V1
  });

  it("says which side the simulator refused, and makes up nothing", async () => {
    let call = 0;
    const readings = await compareReadings(board, after, async () => {
      if (++call === 2) throw new ApiError("There is no ground.", 422);
      return answer(5);
    });
    expect(readings).toEqual({ failures: [{ side: "after", message: "There is no ground.", code: undefined }], rows: [], unchanged: 0 });
  });
});
