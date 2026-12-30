import { describe, expect, it } from "vitest";
import type { Dials } from "../src/core/instruments/decadeBox";
import * as galvanometer from "../src/core/instruments/galvanometer";

const { START, TASKS, UNKNOWNS, amps, faultOf, film, pointer, recover, told } = galvanometer;
const at = (dials: Dials, change: Partial<galvanometer.Bridge> = {}): galvanometer.Bridge => ({ ...START, dials, ...change });
const out = { protection: false };

/** The same bridge by nodal analysis: two unknown voltages, two equations. */
function byNodes(r3: number, r4: number, meter: number): number {
  const [a, b, c] = [1 / 100 + 1 / r3 + 1 / meter, -1 / meter, 6 / 100];
  const d = 1 / 100 + 1 / r4 + 1 / meter;
  const left = (c * d - b * c) / (a * d - b * b);
  const right = (a * c - b * c) / (a * d - b * b);
  return (right - left) / meter;
}

describe("galvanometer in a Wheatstone bridge", () => {
  it("agrees with solving the bridge's nodes", () => {
    expect(amps(START)).toBeCloseTo(byNodes(200, 237, 5670), 12);
    expect(amps(at([0, 2, 0, 0], out))).toBeCloseTo(byNodes(200, 237, 970), 12);
    expect(amps(at([0, 9, 1, 3], { unknown: 1 }))).toBeCloseTo(byNodes(913, 512, 5670), 12);
    expect(amps(START) * 1e6).toBeCloseTo(37.8, 1);
  });

  it("has no current at balance, and turns the other way past it", () => {
    expect(amps(at([0, 2, 3, 7], out))).toBe(0);
    expect(amps(at([0, 5, 1, 2], { ...out, unknown: 1 }))).toBe(0);
    expect(pointer(at([0, 2, 3, 7]))).toBe(0.5);
    expect(pointer(at([0, 2, 3, 6]))).toBeGreaterThan(0.5);
    expect(pointer(at([0, 2, 3, 8]))).toBeLessThan(0.5);
    // One ohm shows only without the protection: about half a division, against a tenth.
    expect(told(at([0, 2, 3, 6], out))).toBe("0.5 divisions right of zero");
    expect(told(at([0, 2, 3, 6]))).toMatch(/^(a hair|0\.1 divisions) right of zero$/);
    expect(told(at([0, 2, 0, 0], out))).toBe("past the right end of the scale");
  });

  it("is damaged above 0.3 mA with the protection out, and never with it in", () => {
    expect(faultOf(at([0, 2, 0, 0], out))).toBeUndefined(); // 0.2 mA: off the scale, but safe
    expect(faultOf(at([0, 1, 0, 0], out))).toContain("made for 0.15 mA");
    expect(faultOf(at([0, 1, 0, 0]))).toBeUndefined();
    // Changing to the second unknown with the protection still out.
    expect(faultOf(at([0, 2, 3, 7], { ...out, unknown: 1 }))).toBeDefined();
    expect(faultOf(recover(at([0, 2, 3, 7], { ...out, unknown: 1 })))).toBeUndefined();
    expect(Number.isFinite(amps(at([0, 0, 0, 0])))).toBe(true);
  });

  it("has tasks that accept balance and explain the rest", () => {
    const done = [at([0, 2, 3, 5]), at([0, 2, 3, 7], out), at([0, 5, 1, 2], { ...out, unknown: 1 })];
    TASKS.forEach((task, i) => {
      expect(task.check(START)).toBeTypeOf("string");
      expect(task.check(done[i])).toBe(true);
    });
    expect(TASKS[0].check(START)).toContain("too low");
    expect(TASKS[0].check(at([0, 2, 5, 0]))).toContain("too high");
    expect(TASKS[0].check(at([0, 2, 3, 7], out))).toContain("Put it in");
    expect(TASKS[1].check(at([0, 2, 3, 7]))).toContain("Take it out");
    expect(TASKS[1].check(at([0, 2, 3, 8], out))).toContain("too high");
    expect(TASKS[2].check(done[1])).toContain("unknown 2");
    for (const { text } of TASKS) for (const ohms of UNKNOWNS) expect(text).not.toContain(String(ohms));
  });

  it("turns with the current in the animation, and rests when there is none", () => {
    expect(film(0, 0.5)).toBe(0);
    expect(film(2, 0.9)).toBeGreaterThan(film(1, 0.9));
    expect(film(3, 0.9)).toBe(-film(2, 0.9));
    expect(film(4, 0.6)).toBe(0);
  });
});
