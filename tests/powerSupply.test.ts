import { describe, expect, it } from "vitest";
import * as supply from "../src/core/instruments/powerSupply";

const { START, TASKS, burns, output, waveAfter } = supply;
const set = (change: Partial<supply.Supply>): supply.Supply => ({ ...START, on: true, ...change });

describe("DC power supply", () => {
  it("goes to constant current when the load asks for more than the limit", () => {
    const now = output(set({ volts: 12, limit: 0.1, load: 100 }));
    expect(now.mode).toBe("CC");
    expect(now.volts).toBeCloseTo(10);
    expect(now.amps).toBeCloseTo(0.1);
    expect(now.watts).toBeCloseTo(1);
  });

  it("holds the voltage while the load takes less", () => {
    expect(output(set({ volts: 12, limit: 0.1, load: 1000 }))).toMatchObject({ mode: "CV", volts: 12, amps: 0.012 });
    expect(output(set({ load: "open" }))).toMatchObject({ mode: "CV", volts: 12, amps: 0, watts: 0 });
    // Exactly at the limit is still constant voltage.
    expect(output(set({ volts: 10, limit: 0.1, load: 100 })).mode).toBe("CV");
  });

  it("limits a short, and gives nothing when off or set to zero", () => {
    expect(output(set({ limit: 0.2, load: "short" }))).toMatchObject({ mode: "CC", volts: 0, amps: 0.2, watts: 0 });
    expect(output(set({ volts: 0, load: "short" }))).toMatchObject({ mode: "CV", amps: 0 });
    expect(output({ ...START, load: 10 })).toMatchObject({ mode: "off", volts: 0, amps: 0 });
  });

  it("warns above a quarter of a watt, and burns the resistor far above it", () => {
    expect(output(set({ volts: 5, load: 100 })).warning).toBeUndefined(); // exactly 0.25 W
    expect(output(set({ volts: 5.1, load: 100 })).warning).toContain("¼ W");
    expect(burns(set({ volts: 12, limit: 0.1, load: 100 }))).toBe(false);
    expect(burns(set({ volts: 12, load: 10 }))).toBe(true);
    expect(burns(set({ volts: 30, limit: 1, load: "short" }))).toBe(false);
  });

  it("has tasks that accept the right settings and explain wrong ones", () => {
    const done = [set({ volts: 5, limit: 0.05, load: 1000 }), set({ volts: 8, limit: 0.05, load: 100 }), set({ limit: 0.2, load: "short" })];
    TASKS.forEach((task, i) => {
      expect(task.check(START)).toBeTypeOf("string");
      expect(task.check(done[i])).toBe(true);
    });
    expect(TASKS[0].check({ ...done[0], on: false })).toContain("switch the output on");
    expect(TASKS[1].check(set({ volts: 2, limit: 0.05, load: 100 }))).toContain("voltage is held");
    expect(TASKS[2].check(set({ limit: 0.5, load: "short" }))).toContain("500 mA");
  });

  it("smooths the mains stage by stage", () => {
    const over = (stage: number) => Array.from({ length: 401 }, (_, i) => waveAfter(stage, i / 200));
    const [low, high] = [(y: number[]) => Math.min(...y), (y: number[]) => Math.max(...y)];
    expect(low(over(0))).toBeCloseTo(-1);
    expect(high(over(1))).toBeCloseTo(0.6);
    expect(low(over(2))).toBeCloseTo(0);
    const ripple = high(over(3)) - low(over(3));
    expect(ripple).toBeGreaterThan(0.05);
    expect(ripple).toBeLessThan(0.3);
    expect(high(over(4)) - low(over(4))).toBe(0);
    // Regulating down needs a little to spare.
    expect(high(over(4))).toBeLessThan(low(over(3)));
  });
});
