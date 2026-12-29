import { describe, expect, it } from "vitest";
import { reading, toCircuit } from "../src/core/bench";
import { newPart } from "../src/core/parts";
import { stats } from "../src/core/signals";
import { format, parseValue } from "../src/core/units";

describe("values", () => {
  it.each([["4.7k", 4700], ["10", 10], ["2.73", 2.73], ["1M", 1e6], ["680p", 6.8e-10], ["-5", -5]])(
    "reads %s", (text, value) => expect(parseValue(text)).toBe(value));

  it.each(["", "k", "1kk", "abc", "1 .control"])("rejects %j", (text) =>
    expect(parseValue(text)).toBeUndefined());

  it("formats with prefixes", () => {
    expect(format(0.0025, "A")).toBe("2.5 mA");
    expect(format(1000, "Ω")).toBe("1 kΩ");
    expect(format(999.99999, "V")).toBe("1 kV");
    expect(format(1e-17, "V")).toBe("0 V");
    expect(format(0.998, "")).toBe("0.998");
    expect(format(-86.4, "°")).toBe("-86.4°");
  });
});

describe("bench", () => {
  it("numbers new parts without reusing a taken id", () => {
    expect(newPart("resistor", ["R1", "R3"]).id).toBe("R2");
    expect(newPart("voltmeter", []).id).toBe("VM1");
  });

  it("turns links into wires", () => {
    const circuit = toCircuit([], [{ source: "V1", sourceHandle: "+", target: "R1", targetHandle: "a" }]);
    expect(circuit.wires).toEqual([{ from: { part: "V1", terminal: "+" }, to: { part: "R1", terminal: "a" } }]);
  });

  it("shows meter readings", () => {
    const result = { type: "op" as const, nodes: {}, terminals: { "M.+": 5, "M.-": 2 }, currents: { "M.+": 0.002 } };
    expect(reading({ id: "M", type: "voltmeter" }, result)).toBe("3 V");
    expect(reading({ id: "M", type: "ammeter" }, result)).toBe("2 mA");
  });
});

describe("waveform figures", () => {
  const x = Array.from({ length: 2001 }, (_, i) => i / 2000);

  it("measures a sine over a whole period", () => {
    const s = stats(x, x.map((t) => 2 + 3 * Math.sin(2 * Math.PI * t)));
    expect(s.mean).toBeCloseTo(2, 6);
    expect(s.rms).toBeCloseTo(Math.sqrt(4 + 9 / 2), 4);
    expect(s.pp).toBeCloseTo(6, 6);
  });

  it("measures a triangle exactly", () => {
    const s = stats([0, 1, 3, 4], [0, 1, -1, 0]);
    expect(s.mean).toBeCloseTo(0);
    expect(s.rms).toBeCloseTo(1 / Math.sqrt(3));
  });
});
