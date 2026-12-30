import { describe, expect, it } from "vitest";
import * as box from "../src/core/instruments/decadeBox";
import { angleOf, ease, held, STOP, SWING } from "../src/core/instruments/needle";

const { START, TASKS, amps, connect, faultOf, film, hottest, ohmsOf, recover, shown, turn } = box;
const set = (dials: box.Dials, change: Partial<box.Box> = {}): box.Box => ({ ...START, dials, ...change });

describe("decade box", () => {
  it("starts at 1000 Ω and adds its dials up", () => {
    expect(ohmsOf(START.dials)).toBe(1000);
    expect(shown(START)).toBe("10.00");
    expect(ohmsOf([0, 2, 3, 5])).toBe(235);
    expect(ohmsOf([10, 10, 10, 10])).toBe(11110);
    expect(turn(START.dials, 2, 7)).toEqual([1, 0, 7, 0]);
  });

  it("follows Ohm's law, for the box or the unknown", () => {
    expect(amps(set([0, 5, 0, 0]))).toBeCloseTo(0.02);
    expect(shown(connect(START, "unknown"))).toBe("14.71");
    // One ohm either side can be told apart.
    expect(shown(set([0, 6, 7, 9]))).toBe("14.73");
    expect(shown(set([0, 6, 8, 1]))).toBe("14.68");
  });

  it("fails at 0 Ω, and above 1 W in any step in use", () => {
    expect(faultOf(set([0, 0, 0, 0]))).toContain("short circuit");
    expect(shown(set([0, 0, 0, 0]))).toBe("OL");
    expect(hottest(set([0, 1, 0, 0]))).toBe(1); // exactly the rating
    expect(faultOf(set([0, 1, 0, 0]))).toBeUndefined();
    expect(faultOf(set([0, 0, 10, 0]))).toBeUndefined(); // the same 100 Ω in smaller steps
    expect(faultOf(set([0, 0, 3, 1]))).toContain("10 Ω resistor");
    expect(faultOf(set([0, 0, 3, 2]))).toBeUndefined();
    expect(faultOf(set([0, 0, 0, 9]))).toContain("1 Ω resistor");
    // Out of the circuit the dials can stand anywhere.
    expect(faultOf(set([0, 0, 0, 0], { connected: "unknown" }))).toBeUndefined();
    expect(faultOf(recover(set([0, 0, 0, 0])))).toBeUndefined();
  });

  it("has tasks that accept the right settings and explain wrong ones", () => {
    const seen = connect(connect(START, "unknown"), "box");
    const done = [set([0, 2, 3, 5]), set([0, 5, 0, 0]), { ...seen, dials: [0, 6, 8, 0] as const }];
    TASKS.forEach((task, i) => {
      expect(task.check(START)).toBeTypeOf("string");
      expect(task.check(done[i])).toBe(true);
    });
    expect(TASKS[1].check({ ...done[1], connected: "unknown" })).toContain("Connect the box");
    // The right value without ever comparing is not a measurement.
    expect(TASKS[2].check(set([0, 6, 8, 0]))).toContain("unknown resistor first");
    expect(TASKS[2].check(connect(START, "unknown"))).toContain("14.71 mA");
    expect(TASKS[2].check({ ...seen, dials: [0, 6, 7, 9] })).toContain("too low");
    expect(TASKS[2].check({ ...seen, dials: [0, 6, 8, 1] })).toContain("too high");
    // The task does not give the answer away.
    expect(TASKS[2].text).not.toContain("680");
  });

  it("shows more current for less resistance in the animation", () => {
    expect(film(0, 0).dials).toEqual([0, 0, 0, 0]);
    expect(film(0, 0.6).dials).toEqual([0, 2, 0, 0]);
    expect(ohmsOf(film(2, 0.5).dials)).toBe(235);
    expect(ohmsOf(film(3, 0.6).dials)).toBe(135);
    const speed = (p: number) => film(3, p + 0.01).moved - film(3, p).moved;
    expect(speed(0.8)).toBeGreaterThan(1.5 * speed(0.1));
  });
});

describe("a meter's pointer", () => {
  it("covers its scale and stops just past the ends", () => {
    expect(angleOf(0)).toBe(-SWING);
    expect(angleOf(0.5)).toBe(0);
    expect(angleOf(1)).toBe(SWING);
    expect(held(7)).toBe(1 + STOP);
    expect(held(-7)).toBe(-STOP);
  });

  it("arrives before a paused stage is shown", () => {
    expect(ease(0, 2, 0)).toBe(0);
    expect(ease(0, 2, 0.6)).toBe(2);
    expect(ease(1, -1, 0.275)).toBeCloseTo(0);
  });
});
