import { describe, expect, it } from "vitest";
import * as bb from "../src/core/instruments/breadboard";

const { START, TASKS, joined, place, sharing, side, strip, under, verdict } = bb;
type Spec = [bb.Kind, bb.Hole, bb.Hole];
/** Builds a board, failing if any part does not fit. */
const build = (...parts: Spec[]): bb.Board =>
  parts.reduce<bb.Board>((board, [kind, from, to]) => {
    const next = place(board, { kind, from, to });
    if (typeof next === "string") throw new Error(next);
    return next;
  }, START);
const GOOD: Spec[] = [["jumper", "P2", "a2"], ["resistor", "c2", "c6"], ["led", "d6", "d9"], ["jumper", "a9", "N9"]];

describe("which holes are joined", () => {
  it("joins five holes of a column, not the row and not across the gap", () => {
    expect([...joined(START, "c5")].sort()).toEqual(["a5", "b5", "c5", "d5", "e5"]);
    expect(strip("e5")).not.toBe(strip("f5"));
    expect(joined(START, "g5").has("j5")).toBe(true);
  });

  it("joins a whole rail, and none of the four rails to another", () => {
    expect(joined(START, "P1").size).toBe(bb.COLUMNS);
    expect(joined(START, "P1").has("p1")).toBe(false);
  });

  it("follows jumpers from clip to clip", () => {
    const board = build(["jumper", "P2", "a2"], ["jumper", "b2", "g7"]);
    expect(joined(board, "j7").has("P20")).toBe(true);
    expect(side(board, "h7")).toBe("+");
    expect(side(board, "a7")).toBeUndefined();
  });
});

describe("placing parts", () => {
  it("refuses a hole that is taken, and moves the one resistor", () => {
    const board = build(["resistor", "a1", "a4"]);
    expect(place(board, { kind: "led", from: "a4", to: "a6" })).toContain("already a leg");
    expect(place(board, { kind: "led", from: "b6", to: "b6" })).toContain("hole of its own");
    const moved = place(board, { kind: "resistor", from: "a4", to: "a8" });
    expect(moved).toMatchObject({ parts: [{ from: "a4", to: "a8" }] });
  });

  it("switches the supply off when the wiring changes", () => {
    const next = place({ ...build(...GOOD), checked: true }, { kind: "jumper", from: "j1", to: "j2" });
    expect(next).toMatchObject({ checked: false });
  });
});

describe("checking the circuit", () => {
  it("lights the LED with the resistor on either side of it", () => {
    expect(verdict(build(...GOOD)).lit).toBe(true);
    expect(verdict(build(["led", "P3", "b3"], ["resistor", "c3", "N8"])).lit).toBe(true);
    // Through the lower half and the lower rails.
    expect(verdict(build(["jumper", "P1", "p1"], ["resistor", "p4", "j4"], ["led", "g4", "g9"], ["jumper", "f9", "N9"])).lit).toBe(true);
  });

  it("warns when both legs share a clip", () => {
    const board = build(["resistor", "a2", "d2"]);
    expect(sharing(board)).toContain("same clip");
    expect(verdict(board)).toMatchObject({ lit: false, message: expect.stringContaining("same clip") });
    expect(sharing(build(["led", "P2", "P9"]))).toContain("LED");
    expect(sharing(build(["resistor", "e2", "f2"]))).toBeUndefined();
  });

  it("notices a reversed LED", () => {
    const [plus, r, , minus] = GOOD;
    expect(verdict(build(plus, r, ["led", "d9", "d6"], minus)).message).toContain("reversed");
    expect(verdict(build(["led", "N3", "P3"])).message).toContain("reversed");
  });

  it("burns an LED that has no resistor, and stops a short circuit", () => {
    expect(verdict(build(["led", "P3", "N5"]))).toMatchObject({ fault: true, message: expect.stringContaining("no resistor") });
    // Bridging the resistor is the same as leaving it out.
    expect(verdict(build(...GOOD, ["jumper", "e2", "e6"])).fault).toBe(true);
    // A resistor beside the LED instead of in line does not save it.
    expect(verdict(build(["led", "P3", "N5"], ["resistor", "P7", "N9"])).fault).toBe(true);
    expect(verdict(build(["jumper", "P1", "a1"], ["jumper", "b1", "N1"]))).toMatchObject({ fault: true, message: expect.stringContaining("short circuit") });
  });

  it("says where an open circuit is open", () => {
    const [plus, r, led, minus] = GOOD;
    expect(verdict(START).message).toContain("no LED");
    expect(verdict(build(plus, led, minus)).message).toContain("no resistor");
    expect(verdict(build(r, led, minus)).message).toContain("+ rail");
    expect(verdict(build(plus, r, led)).message).toContain("− rail");
    expect(verdict(build(plus, r, ["led", "g6", "d9"], minus)).message).toContain("do not share a clip");
    expect(verdict(build(r, led, ["jumper", "e2", "e6"])).message).toContain("bridges the resistor");
  });
});

describe("breadboard tasks and animation", () => {
  it("accept the right answer and explain a wrong one", () => {
    TASKS.forEach((task) => expect(task.check(START)).toBeTypeOf("string"));
    expect(TASKS[0].check({ ...START, selected: "b8" })).toBe(true);
    expect(TASKS[0].check({ ...START, selected: "f8" })).toContain("across the gap");
    expect(TASKS[0].check({ ...START, selected: "e9" })).toContain("column 9");
    expect(TASKS[0].check({ ...START, selected: "e8" })).toContain("itself");
    expect(TASKS[1].check(build(["jumper", "P1", "c5"]))).toBe(true);
    expect(TASKS[1].check(build(["jumper", "P1", "f5"]))).toContain("lower half");
    expect(TASKS[2].check(build(...GOOD))).toContain("check the circuit");
    expect(TASKS[2].check({ ...build(...GOOD), checked: true })).toBe(true);
  });

  it("lifts the top, then pushes the leg in, then lets current flow", () => {
    expect(under(0, 0)).toEqual({ lift: 0, leg: 0, current: false });
    expect(under(1, 0.5)).toEqual({ lift: 1, leg: 0, current: false });
    expect(under(2, 1).leg).toBe(1);
    expect(under(3, 0)).toEqual({ lift: 1, leg: 1, current: true });
  });
});
