import { describe, expect, it } from "vitest";
import digital from "../src/labs/digital";
import { COUNTER, DFF, DIVIDER, LATCH, NAND, V2 } from "../src/labs/digital/circuits";
import { Bench, combinations, table } from "../src/labs/digital/logic";

it("exports id, title, experiments and a view", () => {
  expect(digital.id).toBe("digital");
  expect(digital.View).toBeTypeOf("function");
  expect(digital.experiments.filter((e) => !e.coming).map((e) => e.id)).toEqual(["V-1", "V-2", "V-2-schmitt", "V-2-timer", "V-2-one-shot", "V-3"]);
  for (const e of digital.experiments) if (e.coming) expect(e.coming.length).toBeGreaterThan(20);
});

it("lists every combination once", () => {
  expect(combinations(["a", "b"])).toEqual([{ a: 0, b: 0 }, { a: 0, b: 1 }, { a: 1, b: 0 }, { a: 1, b: 1 }]);
});

describe("NAND gate and inverters", () => {
  it.each(combinations(NAND.inputs))("A=$A B=$B", (values) => {
    const out = new Bench(NAND).apply(values);
    expect(out.Y).toBe(values.A && values.B ? "0" : "1");
    expect(out.joined).toBe(values.A ? "0" : "1");
    expect(out.held).toBe(values.A ? "0" : "1");
  });
});

describe("R-S flip-flop", () => {
  const stored = (q: number) => {
    const bench = new Bench(LATCH);
    bench.apply(q ? { S: 0, R: 1 } : { S: 1, R: 0 });
    bench.apply({ S: 1, R: 1 });
    return bench;
  };

  for (const q of [0, 1])
    it.each(combinations(LATCH.inputs))(`from Q=${q}, S=$S R=$R`, (values) => {
      const out = stored(q).apply(values);
      const expectedQ = !values.S ? "1" : !values.R ? "0" : String(q);
      expect(out.Q).toBe(expectedQ);
      // Both outputs are 1 in the forbidden state; otherwise they are opposites.
      expect(out.nQ).toBe(!values.R ? "1" : !values.S ? "0" : String(1 - q));
    });
});

describe("7474 D flip-flop", () => {
  for (const q of [0, 1] as const)
    it.each(combinations(["PRE", "CLR", "D"]))(`from Q=${q}, PRE=$PRE CLR=$CLR D=$D`, (values) => {
      const bench = new Bench(DFF);
      bench.apply({ PRE: 1, CLR: 1, D: q, CLK: 0 });
      bench.apply({ CLK: 1 });
      bench.apply({ CLK: 0 });
      const level = (bit: number | undefined) => ({
        Q: String(!values.PRE ? 1 : !values.CLR ? 0 : bit),
        nQ: String(!values.CLR ? 1 : !values.PRE ? 0 : 1 - bit!),
      });
      expect(bench.apply(values)).toEqual(level(q)); // no edge yet
      expect(bench.apply({ CLK: 1 })).toEqual(level(values.D));
      expect(bench.apply({ CLK: 0 })).toEqual(level(values.D)); // falling edge: nothing
    });

  it("ignores D while the clock is steady", () => {
    const bench = new Bench(DFF);
    bench.apply({ PRE: 1, CLR: 1, D: 0, CLK: 0 });
    bench.apply({ CLK: 1 });
    expect(bench.apply({ D: 1 }).Q).toBe("0");
  });
});

it("divides the clock frequency by two", () => {
  expect(table(DIVIDER).rows.map((r) => r[1]).join("")).toBe("011001100");
});

it("counts through all 16 codes, wraps and resets", () => {
  const bench = new Bench(COUNTER);
  bench.apply({ RESET: 0, CLK: 0 });
  const seen = [bench.read().count];
  for (let i = 0; i < 16; i++) {
    bench.apply({ CLK: 1 });
    seen.push(bench.apply({ CLK: 0 }).count);
  }
  expect(seen).toEqual(Array.from({ length: 17 }, (_, i) => (i % 16).toString(2).padStart(4, "0")));
  bench.apply({ CLK: 1 });
  expect(bench.apply({ RESET: 1 }).count).toBe("0000");
});

it("builds a table for every V-2 circuit", () => {
  expect(V2.map((s) => table(s).rows.length)).toEqual([4, 8, 16, 9]);
});
