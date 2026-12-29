import { describe, expect, it } from "vitest";
import * as scope from "../src/core/instruments/oscilloscope";
import { lengthOf, nextStage, stageAt } from "../src/core/instruments/timeline";
import { steps125, waveAt } from "../src/core/instruments/waves";

const { START, TASKS, trace, triggerPoint, voltsAt } = scope;
const set = (change: Partial<scope.Scope>): scope.Scope => ({ ...START, ...change });
const heights = (s: scope.Scope, drift = 0) => trace(s, drift).points.map(([, y]) => y);
const span = (y: number[]) => Math.max(...y) - Math.min(...y);

describe("waves and steps", () => {
  it("starts each wave upwards from zero, one up and one down", () => {
    for (const wave of ["sine", "triangle"] as const) {
      expect(waveAt(wave, 0)).toBeCloseTo(0);
      expect(waveAt(wave, 0.25)).toBeCloseTo(1);
      expect(waveAt(wave, 2.75)).toBeCloseTo(-1);
    }
    expect([waveAt("square", 0.1), waveAt("square", 0.6)]).toEqual([1, -1]);
  });

  it("steps 1, 2, 5", () => {
    expect(steps125(0.01, 0.2)).toEqual([0.01, 0.02, 0.05, 0.1, 0.2]);
    expect(scope.TIME_PER_DIV[0]).toBe(1e-6);
    expect(scope.VOLTS_PER_DIV.at(-1)).toBe(5);
  });
});

describe("oscilloscope screen", () => {
  it("shows 2 Vpp at 1 kHz as 4 divisions and 2 cycles at 0.5 V/div and 0.2 ms/div", () => {
    const s = set({ voltsPerDiv: 0.5, timePerDiv: 2e-4 });
    expect(scope.divisionsHigh(s)).toBeCloseTo(4);
    expect(scope.cyclesOnScreen(s)).toBeCloseTo(2);
    const y = heights(s);
    expect(span(y)).toBeCloseTo(4, 2);
    // Two cycles: two upward crossings of the centre line after the start.
    expect(y.filter((v, i) => i > 1 && y[i - 1] < -1e-6 && v >= -1e-6).length).toBe(2);
  });

  it("starts the trace at the trigger level, on the chosen slope", () => {
    for (const wave of ["sine", "triangle", "square"] as const)
      for (const slope of ["rising", "falling"] as const) {
        const s = set({ wave, slope, level: 0.4 });
        const at = triggerPoint(s)!;
        if (wave !== "square") expect(voltsAt(s, at)).toBeCloseTo(0.4, 2);
        const after = voltsAt(s, at + 0.01), before = voltsAt(s, at - 0.01);
        expect(Math.sign(after - before)).toBe(slope === "rising" ? 1 : -1);
      }
  });

  it("drifts when the level misses the signal", () => {
    const s = set({ level: 1.5 });
    expect(triggerPoint(s)).toBeUndefined();
    expect(trace(s, 0.1).triggered).toBe(false);
    expect(heights(s, 0.1)[0]).not.toBeCloseTo(heights(s, 0.3)[0]);
    // A locked trace does not care when it starts.
    expect(heights(START, 0.1)).toEqual(heights(START, 0.3));
  });

  it("couples: DC keeps the offset, AC removes it, GND shows a flat line", () => {
    const middle = (s: scope.Scope) => (Math.max(...heights(s)) + Math.min(...heights(s))) / 2;
    expect(middle(set({ offset: 2 }))).toBeCloseTo(2, 2);
    expect(middle(set({ offset: 2, coupling: "AC" }))).toBeCloseTo(0, 2);
    expect(span(heights(set({ offset: 2, coupling: "GND", position: 1 })))).toBe(0);
    expect(heights(set({ coupling: "GND", position: 1 }))[0]).toBe(1);
  });

  it("shows a tenth through a x10 probe, and still measures the true value", () => {
    const s = set({ probe: 10 });
    expect(scope.divisionsHigh(s)).toBeCloseTo(0.2);
    expect(scope.measurements(s).vpp).toBeCloseTo(2);
    expect(scope.measurements(set({ offset: 3, wave: "square" })).rms).toBeCloseTo(Math.sqrt(10));
  });

  it("notices a trace that leaves the screen, and one too fast to see", () => {
    expect(scope.measurements(set({ voltsPerDiv: 0.2 })).offScreen).toBe(true);
    expect(scope.measurements(START).offScreen).toBe(false);
    const fast = trace(set({ frequency: 1e5, timePerDiv: 0.01 }));
    expect(fast.band).toEqual([-1, 1]);
  });

  it("draws Lissajous figures: a circle at 90 degrees, a line at 0", () => {
    for (const [x, y] of scope.lissajous(set({ phase: 90 }))) expect(Math.hypot(x, y)).toBeCloseTo(1);
    for (const [x, y] of scope.lissajous(set({ phase: 0 }))) expect(x).toBeCloseTo(y);
    const closed = scope.lissajous(set({ ratio: 1.5, phase: 40 }));
    expect(closed[0][1]).toBeCloseTo(closed.at(-1)![1]);
  });
});

describe("oscilloscope tasks", () => {
  const done = [
    set({ voltsPerDiv: 0.5, timePerDiv: 2e-4 }),
    set({ slope: "falling", level: 0.5 }),
    set({ mode: "xy", ratio: 2, phase: 0 }),
  ];
  it("starts undone, says what is wrong, and accepts the right settings", () => {
    TASKS.forEach((task, i) => {
      expect(task.check(START)).toBeTypeOf("string");
      expect(task.check(done[i])).toBe(true);
    });
    expect(TASKS[0].check(set({ timePerDiv: 2e-4 }))).toContain("2 divisions high");
    expect(TASKS[1].check(set({ slope: "falling", level: 3 }))).toContain("drifts");
    expect(TASKS[2].check(set({ mode: "xy", ratio: 0.5 }))).toContain("0.5 times");
    expect(TASKS[2].check(set({ mode: "xy", ratio: 2, phase: 95 }))).toContain("folds");
  });
});

describe("cathode ray tube", () => {
  it("fires, bends, sweeps, draws and flies back dark", () => {
    expect(scope.CRT_STAGES).toHaveLength(5);
    expect(scope.crt(0, 0.1).reach).toBeLessThan(1);
    expect(scope.crt(1, 0.5)).toMatchObject({ horizontal: 0, on: true });
    expect(scope.crt(2, 0)).toMatchObject({ horizontal: -1, vertical: 0 });
    expect(scope.crt(3, 1)).toMatchObject({ horizontal: 1, drawn: 1 });
    expect(scope.crt(4, 0.5)).toMatchObject({ on: false, horizontal: 0 });
  });

  it("finds the stage at a time, wraps round, and steps to the next", () => {
    const stages = scope.CRT_STAGES;
    expect(stageAt(stages, 0)).toEqual({ index: 0, progress: 0 });
    expect(stageAt(stages, 6.5)).toEqual({ index: 1, progress: 0.5 });
    expect(stageAt(stages, lengthOf(stages) + 1).index).toBe(0);
    expect(nextStage(stages, 6.5)).toBe(9);
    expect(nextStage(stages, lengthOf(stages) - 0.1)).toBe(0);
  });
});
