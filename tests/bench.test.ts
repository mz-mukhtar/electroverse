import { describe, expect, it } from "vitest";
import { newPart, reading, toCircuit } from "../src/core/bench";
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
    const result = { nodes: {}, terminals: { "M.+": 5, "M.-": 2 }, currents: { "M.+": 0.002 } };
    expect(reading({ id: "M", type: "voltmeter" }, result)).toBe("3 V");
    expect(reading({ id: "M", type: "ammeter" }, result)).toBe("2 mA");
  });
});
