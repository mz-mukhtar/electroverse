import { describe, expect, it } from "vitest";
import comms from "../src/labs/comms";
import {
  DEFAULTS, ebn0Points, erfc, fromDecibels, gaussian, problem, random, simulateBpsk, simulatePoint, theoretical, wilson,
} from "../src/labs/comms/bpsk";

it("exports id, title, experiments and a view", () => {
  expect(comms.id).toBe("comms");
  expect(comms.experiments).toHaveLength(1);
  expect(comms.View).toBeTypeOf("function");
});

describe("theory", () => {
  // Reference values of erfc.
  it.each([[0, 1], [0.5, 0.4795001221869535], [1, 0.15729920705028513], [2, 0.004677734981047266],
           [3, 2.209049699858544e-5], [5, 1.5374597944280349e-12], [-1, 1.8427007929497148]])("erfc(%f)", (x, value) => {
    expect(erfc(x) / value).toBeCloseTo(1, 12);
  });

  it("is continuous where the two methods meet", () => {
    const slope = (-2 / Math.sqrt(Math.PI)) * Math.exp(-4);
    expect(erfc(2 - 1e-9) - erfc(2)).toBeCloseTo(-slope * 1e-9, 15);
  });

  it("is 0.5 erfc(sqrt(Eb/N0)) with Eb/N0 in decibels", () => {
    expect(theoretical(0)).toBeCloseTo(0.0786496, 7);
    expect(theoretical(10) / 3.872108e-6).toBeCloseTo(1, 5);
    expect(fromDecibels(3)).toBeCloseTo(1.99526, 5);
  });
});

describe("Wilson 95% interval", () => {
  it.each([[0, 10, 0, 0.2775], [5, 10, 0.2366, 0.7634], [10, 10, 0.7225, 1], [1, 1000, 0.000177, 0.005648]])(
    "%i errors in %i", (k, n, low, high) => {
      const interval = wilson(k, n);
      expect(interval.low).toBeCloseTo(low, 4);
      expect(interval.high).toBeCloseTo(high, 4);
    });
});

describe("noise", () => {
  it("is standard normal", () => {
    const next = gaussian(random(7));
    const values = Array.from({ length: 200_000 }, next);
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
    expect(mean).toBeCloseTo(0, 2);
    expect(variance).toBeCloseTo(1, 1);
  });
});

describe("simulation", () => {
  it("repeats with the same seed and changes with another", () => {
    const settings = { ...DEFAULTS, bits: 5000, to: 4 };
    expect(simulateBpsk(settings)).toEqual(simulateBpsk(settings));
    expect(simulateBpsk({ ...settings, seed: 2 }).map((p) => p.errors)).not.toEqual(simulateBpsk(settings).map((p) => p.errors));
  });

  it("gives a point the same result whatever the range", () => {
    const alone = simulatePoint(4, 2000, 1);
    expect(simulateBpsk({ ...DEFAULTS, bits: 2000, from: 2, to: 6 })[2]).toEqual(alone);
  });

  it("agrees with theory within sampling error", () => {
    for (const seed of [1, 2, 3])
      for (const db of [0, 2, 4, 6]) {
        const p = simulatePoint(db, 200_000, seed);
        const sd = Math.sqrt((p.theory * (1 - p.theory)) / p.bits);
        expect(Math.abs(p.ber - p.theory), `seed ${seed}, ${db} dB`).toBeLessThan(4 * sd);
        expect(p.low).toBeLessThan(p.ber);
        expect(p.high).toBeGreaterThan(p.ber);
      }
  });

  it("covers the theory about 95% of the time", () => {
    let covered = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const p = simulatePoint(3, 2000, seed);
      if (p.low <= p.theory && p.theory <= p.high) covered++;
    }
    expect(covered / 400).toBeGreaterThan(0.92);
    expect(covered / 400).toBeLessThan(0.98);
  });
});

describe("limits", () => {
  it("accepts the defaults and lists their points", () => {
    expect(problem(DEFAULTS)).toBeUndefined();
    expect(ebn0Points(DEFAULTS)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(ebn0Points({ ...DEFAULTS, to: 1, step: 0.3 })).toEqual([0, 0.3, 0.6, 0.9]);
  });

  it.each([
    { bits: 10 }, { bits: 2e6 }, { bits: 100.5 }, { step: 0 }, { step: -1 }, { from: 5, to: 4 }, { from: -20 },
    { to: 30 }, { step: 0.01 }, { bits: 1e6, step: 0.25 }, { seed: -1 }, { seed: NaN },
  ])("refuses %j", (change) => expect(problem({ ...DEFAULTS, ...change })).toBeTruthy());
});
