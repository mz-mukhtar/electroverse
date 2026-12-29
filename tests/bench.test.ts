import { describe, expect, it } from "vitest";
import { reading, toCircuit } from "../src/core/bench";
import { MODELS, type Part } from "../src/core/circuit";
import { leads } from "../src/ui/bench/flow";
import { newPart } from "../src/core/parts";
import { HINT, needsHint } from "../src/core/hint";
import { probesOf, stats } from "../src/core/signals";
import { ApiError } from "../src/core/simulate";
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

describe("semiconductors", () => {
  it("starts from a model on the allowed list", () => {
    for (const type of Object.keys(MODELS) as (keyof typeof MODELS)[]) {
      const part = newPart(type, []);
      expect("model" in part && (MODELS[type] as readonly string[]).includes(part.model)).toBe(true);
    }
  });

  it("measures a transistor between the right terminals", () => {
    const part = newPart("bjt", []);
    expect(probesOf(part).map((s) => s.name)).toEqual(["V(Q1 CE)", "V(Q1 BE)", "I(Q1 C)", "I(Q1 B)", "I(Q1 E)"]);
    const result = { type: "op" as const, nodes: {}, terminals: { "Q1.c": 6, "Q1.e": 1 }, currents: { "Q1.c": 0.002 } };
    expect(reading(part, result)).toBe("CE 5 V, C 2 mA");
  });
});

describe("explanation fallback", () => {
  it("shows the hint when Gemini fails or is too slow", () => {
    for (const status of [500, 502, 503, 504]) expect(needsHint(new ApiError("x", status))).toBe(true);
    expect(needsHint(new DOMException("slow", "TimeoutError"))).toBe(true);
    expect(needsHint(new TypeError("Failed to fetch"))).toBe(true);
  });

  it("does not show it when the request itself was refused", () => {
    for (const status of [413, 422, 429]) expect(needsHint(new ApiError("x", status))).toBe(false);
  });

  it("is fixed text with no numbers", () => expect(HINT).not.toMatch(/\d/));
});

describe("positive leads", () => {
  const parts = [
    { id: "V1", type: "vsource", value: 5 }, { id: "R1", type: "resistor", value: 1 },
    { id: "R2", type: "resistor", value: 1 }, { id: "GND", type: "ground" },
  ] as Part[];
  const link = (from: string, to: string) => {
    const [source, sourceHandle] = from.split("."), [target, targetHandle] = to.split(".");
    return { source, sourceHandle, target, targetHandle };
  };
  const links = [link("V1.+", "R1.a"), link("R1.b", "R2.a"), link("R2.b", "V1.-"), link("V1.-", "GND.gnd")];

  it("colours the positive end of a DC source, and nothing else", () => {
    expect([...leads(parts, links)]).toEqual([links[0]]);
  });

  it("follows the sign of the source", () => {
    const negative = parts.map((p) => (p.id === "V1" ? { ...p, value: -5 } : p)) as Part[];
    // The negative terminal is now the positive one, but it is ground.
    expect(leads(negative, links).size).toBe(0);
  });

  it("colours nothing for a source whose polarity alternates", () => {
    const sine = parts.map((p) => (p.id === "V1" ? { ...p, type: "sine", frequency: 50 } : p)) as Part[];
    expect(leads(sine, links).size).toBe(0);
  });
});
