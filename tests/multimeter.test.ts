import { describe, expect, it } from "vitest";
import * as meter from "../src/core/instruments/multimeter";
import { along, dots, lengthOf } from "../src/core/instruments/path";

const { START, TASKS, blows, plug, reading } = meter;
type Meter = meter.Meter;
const probes = (dial: meter.Dial, red?: meter.Spot, black?: meter.Spot, more: Partial<Meter> = {}): Meter => ({
  ...START, dial, red: { socket: dial === "ma" ? "ma" : "v", spot: red }, black: { socket: "com", spot: black }, ...more,
});
const shows = (m: Meter) => `${reading(m).display} ${reading(m).unit}`;

describe("multimeter readings", () => {
  it("reads the divider's voltages, with a minus sign for reversed leads", () => {
    expect(shows(probes("vdc", "C", "G"))).toBe("6.19 V");
    expect(shows(probes("vdc", "B", "C"))).toBe("2.81 V");
    expect(shows(probes("vdc", "P", "G"))).toBe("9.00 V");
    expect(shows(probes("vdc", "G", "C"))).toBe("−6.19 V");
    // The same, by swapping the plugs instead of the probes.
    expect(shows(plug(probes("vdc", "C", "G"), "red", "com"))).toBe("−6.19 V");
    expect(shows(probes("vdc", "C", "G", { power: false }))).toBe("0.00 V");
    expect(shows(probes("vdc", "C"))).toBe("0.00 V");
  });

  it("reads 2.81 mA in place of the link", () => {
    expect(shows(probes("ma", "P", "B", { link: false }))).toBe("2.81 mA");
    expect(shows(probes("ma", "B", "P", { link: false }))).toBe("−2.81 mA");
    const still = reading(probes("ma", "P", "B"));
    expect(Number(still.display)).toBeLessThan(0.1);
    expect(still.warning).toContain("link is still in");
    // Across the 1 kΩ the meter bypasses it: about 9 V / 2.2 kΩ.
    expect(shows(probes("ma", "B", "C"))).toBe("4.08 mA");
  });

  it("blows the fuse across the supply, whatever the dial says", () => {
    expect(blows(probes("ma", "P", "G"))).toBe(true);
    expect(blows({ ...probes("ma", "P", "G"), dial: "vdc" })).toBe(true);
    expect(blows(probes("ma", "P", "G", { power: false }))).toBe(false);
    expect(blows(probes("vdc", "P", "G"))).toBe(false);
    expect(blows(probes("ma", "P", "B", { link: false }))).toBe(false);
  });

  it("measures resistance with the power off, OL for an open circuit, and warns when powered", () => {
    const off = { power: false };
    expect(shows(probes("ohm", "B", "C", off))).toBe("1.00 kΩ");
    expect(shows(probes("ohm", "C", "G", off))).toBe("2.20 kΩ");
    expect(shows(probes("ohm", "P", "G", off))).toBe("3.20 kΩ");
    expect(shows(probes("ohm", "P", "G", { power: false, link: false }))).toBe("OL Ω");
    expect(shows(probes("ohm", "B", undefined, off))).toBe("OL Ω");
    expect(reading(probes("ohm", "B", "C")).warning).toContain("powered");
  });

  it("beeps for a join, and tells the diode's two directions apart", () => {
    const off = { power: false };
    expect(reading(probes("cont", "P", "B", off))).toMatchObject({ beep: true, display: "0.0" });
    expect(reading(probes("cont", "P", "B", { power: false, link: false })).beep).toBeUndefined();
    expect(shows(probes("cont", "B", "C", off))).toBe("OL Ω");
    expect(shows(probes("diode", "E", "F"))).toBe("0.62 V");
    expect(shows(probes("diode", "F", "E"))).toBe("OL V");
  });

  it("says so when a lead is in the wrong socket, or V AC is used on DC", () => {
    expect(reading({ ...probes("ma", "P", "B", { link: false }), dial: "vdc" }).warning).toContain("VΩ socket");
    expect(reading(probes("vac", "C", "G"))).toMatchObject({ display: "0.00", warning: expect.stringContaining("V DC") });
    expect(reading(START).display).toBe("");
  });

  it("never puts two plugs in one socket", () => {
    const m = plug(START, "red", "com");
    expect([m.red.socket, m.black.socket]).toEqual(["com", "v"]);
    expect(plug(START, "red", "ma").black.socket).toBe("com");
  });
});

describe("multimeter tasks", () => {
  it("accept the right measurement and explain a wrong one", () => {
    const done = [probes("vdc", "C", "G"), probes("ohm", "C", "B", { power: false }), probes("ma", "P", "B", { link: false })];
    TASKS.forEach((task, i) => {
      expect(task.check(START)).toBeTypeOf("string");
      expect(task.check(done[i])).toBe(true);
    });
    expect(TASKS[0].check(probes("vdc", "G", "C"))).toContain("wrong way round");
    expect(TASKS[1].check(probes("ohm", "B", "C"))).toContain("Switch it off");
    expect(TASKS[2].check(probes("ma", "P", "B"))).toContain("link out");
  });
});

describe("moving dots", () => {
  it("places them along a line and wraps them round", () => {
    const corner = [[0, 0], [10, 0], [10, 10]] as const;
    expect(lengthOf(corner)).toBe(20);
    expect(along(corner, 0.75)).toEqual([10, 5]);
    expect(dots(4, 0.9).every((d) => d >= 0 && d < 1)).toBe(true);
    expect(meter.flow(1).branch).toBeLessThan(meter.flow(1).loop / 10);
    expect(meter.flow(3).branch).toBeGreaterThan(5 * meter.flow(0).loop);
  });
});
