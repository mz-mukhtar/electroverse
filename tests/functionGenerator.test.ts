import { describe, expect, it } from "vitest";
import * as gen from "../src/core/instruments/functionGenerator";

const { START, TASKS, clips, cyclesIn, frequency, inside, loudness, measurements, voltsPerDiv } = gen;
const set = (change: Partial<gen.Generator>): gen.Generator => ({ ...START, ...change });

describe("function generator", () => {
  it("halves 10 Vpp into a 50 ohm load", () => {
    expect(measurements(set({ vpp: 10 })).vpp).toBeCloseTo(10);
    expect(measurements(set({ vpp: 10, load: 50 })).vpp).toBeCloseTo(5);
    expect(measurements(set({ vpp: 10, load: 1000 })).vpp).toBeCloseTo(9.524, 3);
  });

  it("covers 1 Hz to 1 MHz with the dial and the range", () => {
    expect(frequency(set({ dial: 1, range: 1 }))).toBe(1);
    expect(frequency(set({ dial: 10, range: 1e5 }))).toBe(1e6);
    expect(measurements(set({ dial: 2.5, range: 1000 })).period).toBeCloseTo(0.0004);
  });

  it("gives the RMS of each wave, with the offset counted", () => {
    expect(measurements(set({ vpp: 2 })).rms).toBeCloseTo(0.7071, 3);
    expect(measurements(set({ vpp: 2, wave: "square" })).rms).toBeCloseTo(1);
    expect(measurements(set({ vpp: 2, wave: "triangle" })).rms).toBeCloseTo(0.5774, 3);
    const lifted = measurements(set({ vpp: 2, offset: 3 }));
    expect(lifted.peak).toBeCloseTo(4);
    expect(lifted.rms).toBeCloseTo(Math.sqrt(9 + 0.5), 3);
  });

  it("cuts the wave off at the amplifier's limit", () => {
    const g = set({ vpp: 10, offset: 7 });
    expect(clips(g)).toBe(true);
    expect(measurements(g).high).toBe(10);
    expect(clips(set({ vpp: 20 }))).toBe(false);
  });

  it("keeps the screen's scale when a load is connected, and the trace on it", () => {
    for (const vpp of [0, 0.1, 2, 6, 20])
      for (const offset of [0, -3, 10]) {
        const g = set({ vpp, offset });
        expect(voltsPerDiv({ ...g, load: 50 })).toBe(voltsPerDiv(g));
        expect(measurements(g).peak / voltsPerDiv(g)).toBeLessThanOrEqual(4);
      }
  });

  it("is silent outside what can be heard", () => {
    expect(loudness(START)).toBeGreaterThan(0);
    expect(loudness(START)).toBeLessThanOrEqual(0.12);
    expect(loudness(set({ dial: 1, range: 1 }))).toBe(0);
    expect(loudness(set({ dial: 3, range: 1e4 }))).toBe(0);
  });

  it("has tasks that accept the right settings and explain wrong ones", () => {
    const done = [
      set({ dial: 1, range: 1000, vpp: 2 }), set({ vpp: 10, load: 50 }),
      set({ wave: "square", dial: 10, range: 1000, vpp: 5, offset: 2.5 }),
    ];
    TASKS.forEach((task, i) => {
      expect(task.check(START)).toBeTypeOf("string");
      expect(task.check(done[i])).toBe(true);
    });
    expect(TASKS[0].check({ ...done[0], vpp: 4 })).toContain("peak to peak");
    expect(TASKS[1].check({ ...done[1], vpp: 5 })).toContain("2.5 V");
    expect(TASKS[2].check({ ...done[2], offset: 0 })).toContain("lift it");
  });

  it("makes the square and the sine from the capacitor's triangle", () => {
    expect(inside(0)).toMatchObject({ triangle: -1, charging: true });
    expect(inside(0.5).triangle).toBeCloseTo(1);
    expect(inside(0.75)).toMatchObject({ charging: false, square: -1 });
    for (const c of [0.1, 0.3, 0.6, 0.9]) expect(inside(c).sine).toBeCloseTo(-Math.cos(2 * Math.PI * c));
    // The stages run on without a jump, and the last one speeds up.
    expect(cyclesIn(0, 1)).toBe(cyclesIn(1, 0));
    expect(cyclesIn(4, 1) - cyclesIn(4, 0.5)).toBeGreaterThan(3 * cyclesIn(4, 0.5));
  });
});
