import { describe, expect, it } from "vitest";
import * as meters from "../src/core/instruments/meters";

const { START, TASKS, change, faultOf, film, measured, noteOf, ohmsOf, recover, reverseOne, series, share, shunt, solve } = meters;
type Bench = meters.Bench;
const bench = (ammeter: Partial<meters.Meter>, voltmeter: Partial<meters.Meter> = {}): Bench =>
  change(change(START, "ammeter", ammeter), "voltmeter", voltmeter);

describe("ammeter and voltmeter", () => {
  it("reads the current and the voltages, a little changed by the meters themselves", () => {
    expect(solve(START).loop * 1000).toBeCloseTo(3.125);
    expect(measured(bench({ place: "loop", range: 5 }), "ammeter")).toBeCloseTo(10000 / 3220);
    const across = 1 / (1 / 2200 + 1 / 100000);
    expect(measured(bench({}, { place: "r2", range: 10 }), "voltmeter")).toBeCloseTo((10 * across) / (1000 + across));
    expect(measured(bench({}, { place: "supply", range: 10 }), "voltmeter")).toBe(10);
    expect(measured(bench({}, { place: "r1" }), "voltmeter") + measured(bench({}, { place: "r2" }), "voltmeter")).toBeCloseTo(10, 1);
    expect(measured(START, "ammeter")).toBe(0);
  });

  it("has the resistance of its coil with a shunt, or with a series resistor", () => {
    for (const range of [1, 5, 50]) expect(ohmsOf("ammeter", range)).toBeCloseTo(1 / (1 / 1000 + 1 / shunt(range)));
    for (const range of [1, 10, 50]) expect(ohmsOf("voltmeter", range)).toBeCloseTo(1000 + series(range));
    expect(ohmsOf("ammeter", 5)).toBeCloseTo(20);
    expect(ohmsOf("voltmeter", 10)).toBeCloseTo(100000); // 10 kΩ for each volt, as on the written page
  });

  it("drives a reversed meter against its left stop, without harm", () => {
    const b = bench({ place: "loop", range: 5, reversed: true });
    expect(share(b, "ammeter")).toBeCloseTo(-0.62, 2);
    expect(faultOf(b)).toBeUndefined();
    expect(noteOf(b)).toContain("ammeter is pressed against the left stop");
  });

  it("shows why a voltmeter in line stops the circuit", () => {
    const b = bench({ place: "loop", range: 5 }, { place: "loop", range: 10 });
    expect(solve(b).loop * 1000).toBeLessThan(0.1);
    expect(measured(b, "voltmeter")).toBeGreaterThan(9.6);
    expect(solve(b).r2).toBeLessThan(0.3);
    expect(noteOf(b)).toContain("100 kΩ");
    expect(noteOf(b)).toContain("stopped working");
    expect(faultOf(b)).toBeUndefined();
    expect(noteOf(bench({ place: "loop" }, { place: "r2" }))).toBeUndefined();
  });

  it("fails with the ammeter across anything, and with a needle far past its scale", () => {
    for (const range of [1, 5, 50]) {
      expect(faultOf(bench({ place: "supply", range }))).toContain("short circuit");
      for (const place of ["r1", "r2"] as const) expect(faultOf(bench({ place, range }))).toContain("easy way round");
    }
    expect(faultOf(bench({ place: "supply", range: 50 }))).toContain("5 A");
    expect(faultOf(bench({ place: "loop", range: 1 }))).toContain("3.0 times");
    for (const place of ["loop", "r1", "r2", "supply"] as const)
      expect(faultOf(bench({}, { place, range: 1 })), place).toContain("voltmeter is driven to");
    expect(faultOf(bench({ place: "loop", range: 1, reversed: true }))).toBeDefined();
    for (const place of ["loop", "r1", "r2", "supply"] as const) expect(faultOf(bench({}, { place, range: 10 })), place).toBeUndefined();
  });

  it("takes only the meter in trouble out", () => {
    const b = recover(bench({ place: "loop", range: 1 }, { place: "r2", range: 10 }));
    expect(b.ammeter).toMatchObject({ place: "off", range: 50 });
    expect(b.voltmeter).toMatchObject({ place: "r2", range: 10 });
    expect(faultOf(b)).toBeUndefined();
    expect(recover(START)).toBe(START);
  });
});

describe("ammeter and voltmeter tasks", () => {
  const current = (change: Partial<meters.Meter> = {}) => bench({ place: "loop", range: 5, read: "3.1", ...change });
  const voltage = (change: Partial<meters.Meter> = {}) => bench({}, { place: "r2", range: 10, read: "6.8", ...change });

  it("accept a reading within one small division, and a comma", () => {
    for (const read of ["3.1", "3,1", " 3.2", "3.125"]) expect(TASKS[0].check(current({ read })), read).toBe(true);
    for (const read of ["2.9", "3.3", "31", "0.0031"]) expect(TASKS[0].check(current({ read })), read).toContain("0.1 mA");
    for (const read of ["6.8", "6.875", "7"]) expect(TASKS[1].check(voltage({ read })), read).toBe(true);
    expect(TASKS[1].check(voltage({ read: "6.4" }))).toContain("0.2 V");
    for (const read of ["", "  ", "abc"]) expect(TASKS[0].check(current({ read }))).toContain("type the current in mA");
  });

  it("explain what is missing", () => {
    for (const task of TASKS) expect(task.check(START)).toBeTypeOf("string");
    expect(TASKS[0].check(START)).toContain("in line");
    expect(TASKS[0].check(change(current(), "voltmeter", { place: "loop" }))).toContain("voltmeter");
    expect(TASKS[0].check(current({ range: 50 }))).toContain("lowest range");
    expect(TASKS[0].check(current({ reversed: true }))).toContain("Swap the leads");
    expect(TASKS[1].check(voltage({ place: "r1" }))).toContain("across the 2.2 kΩ");
    expect(TASKS[1].check(voltage({ range: 50 }))).toContain("lowest range");
    // Both at once: the loop now also feeds the voltmeter, and the needle still agrees.
    expect(TASKS[0].check(change(current({ read: "3.2" }), "voltmeter", { place: "r2", range: 10 }))).toBe(true);
  });

  it("want a reversed meter put right, not only taken away", () => {
    const [first, again] = [reverseOne(START), reverseOne(reverseOne(START))];
    expect([first.backwards, again.backwards]).toEqual(["ammeter", "voltmeter"]);
    for (const b of [first, again]) {
      expect(faultOf(b)).toBeUndefined();
      expect(TASKS[2].check(b)).toContain("Swap that meter's leads");
      expect(TASKS[2].check(change(b, b.backwards!, { place: "off" }))).toContain("again");
      expect(TASKS[2].check(change(b, b.backwards!, { reversed: false }))).toBe(true);
    }
    // One reversed by the student counts too.
    const own = change(bench({ place: "loop", range: 5, reversed: true }), "ammeter", { reversed: false });
    expect(TASKS[2].check(own)).toBe(true);
    expect(TASKS[2].check(bench({ place: "loop", range: 5 }))).toContain("Set up a reversed meter");
  });

  it("moves the animation's pointer to full scale with 0.1 mA in the coil", () => {
    expect(film(0, 0)).toBe(0);
    for (const stage of [0, 1, 2]) expect(film(stage, 0.6)).toBe(1);
    expect(shunt(5)).toBeCloseTo(20.41, 2);
    expect(series(10)).toBeCloseTo(99000);
  });
});
