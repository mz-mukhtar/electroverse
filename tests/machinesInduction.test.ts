// The induction motor model and benches against the values expected of them.
import { describe, expect, it } from "vitest";
import { at, blocked, blockedAt, breakdown, noLoad, onLoad, outputFrom, rated, rotorVoltage, starting, type Method } from "../src/labs/machines/induction";
import { excitingByManual, MOTORS, probe, seriesByManual, windingsOf } from "../src/labs/machines/inductionBench";
import { near, work } from "./machinesKit";

const [explorer, tests, start, performance] = MOTORS;

describe("induction motor", () => {
  it("at rated output", () => {
    const point = rated();
    near(point.s, 0.0487);
    near(point.rpm, 1427);
    near(point.i, 4.99);
    near(point.p, 2675);
    near(point.pf, 0.815);
    near(point.out / point.p, 0.822);
    near(point.torque, 15.1);
  });

  it("at no load", () => {
    const point = noLoad(380)!;
    near(point.i, 2.63);
    near(point.p, 219);
    near(point.pf, 0.127);
  });

  it("with the rotor held at rated current", () => {
    near(blockedAt(4.99), 73.6);
    const point = blocked(blockedAt(4.99));
    near(point.i, 4.99);
    near(point.p, 373);
    near(point.pf, 0.587);
  });

  it("at breakdown", () => {
    const most = breakdown(380);
    near(most.torque, 42.2);
    near(most.s, 0.325);
    // More rotor resistance moves it towards standstill and leaves it as large.
    const more = breakdown(380, 2);
    near(more.torque, most.torque);
    expect(more.s).toBeGreaterThan(most.s);
  });

  it.each([
    ["dol", 25.7, 25.7, 27.7], ["stardelta", 8.57, 8.57, 9.24], ["auto65", 16.7, 10.9, 11.7], ["auto80", 20.6, 16.5, 17.7],
    ["reactor", 14.0, 14.0, 8.16], ["rotor", 15.8, 15.8, 41.1],
  ] as [Method, number, number, number][])("starting %s", (method, motor, supply, torque) => {
    const first = starting(method);
    near(first.motor, motor);
    near(first.supply, supply);
    near(first.torque, torque);
  });

  it("has 314.5 V between its open slip rings", () => near(rotorVoltage(380), 314.5));

  it("gives a load generator exactly what the manual's formula adds up to", () => {
    for (const load of [undefined, 200, 60, 30, 22]) {
      const now = onLoad(380, load);
      near(outputFrom(now.va, now.ia, now.if, 220), now.motor.out, 0.001);
    }
    expect(onLoad(100, 15).stalled).toBe(true);
  });

  it("turns as a generator above synchronous speed and brakes against the field", () => {
    expect(at(380, -0.05).torque).toBeLessThan(0);
    expect(at(380, -0.05).p).toBeLessThan(0);
    expect(at(380, 1.5).torque).toBeGreaterThan(0);
  });
});

describe("the explorer", () => {
  it("marks its regions and never trips", () => {
    const bench = work(explorer).power().set("v", 380);
    expect(bench.state.powered).toBe(true);
    near(bench.meters().i1, 25.7);
    for (const [slip, region] of [[1.5, "braking"], [1, "standstill"], [0.05, "motoring"], [0, "synchronous speed"], [-0.5, "generating"]] as const) {
      bench.set("slip", slip).record();
      expect(bench.now.rows.at(-1)!.data.region).toBe(region);
    }
    expect(bench.answer("tmax", "42")).toBe(true);
    expect(bench.answer("smax", "0.33")).toBe(true);
    // With that resistance added the greatest torque is the starting torque.
    expect(bench.answer("rmax", "3.74")).toBe(true);
    near(breakdown(380, 3.74).s, 1);
  });
});

describe("induction motor tests", () => {
  it("shuffles the terminals and finds them by continuity and the series test", () => {
    const seen = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const windings = windingsOf(seed);
      expect(windings.flat().sort()).toEqual([1, 2, 3, 4, 5, 6]);
      seen.add(JSON.stringify(windings));
      const [[a1, a2], [b1, b2]] = windings;
      expect(probe(seed, "continuity", a1, a2).v).toBe(12);
      expect(probe(seed, "continuity", a1, b1).v).toBe(0);
      // Only an end joined to a start makes the third winding read.
      expect(probe(seed, "series", a2, b1).v).toBe(12);
      expect(probe(seed, "series", a2, b2).v).toBe(0);
      expect(probe(seed, "series", a1, b1).v).toBe(0);
    }
    expect(seen.size).toBeGreaterThan(30);
  });

  it("keeps the rows of a search, and marks any consistent set of starts", () => {
    const bench = work(tests, 7).choose("first", "1").choose("second", "2").power().record();
    bench.power().choose("second", "3").power().record();
    expect(bench.now.rows.map((r) => [r.data.first, r.data.second])).toEqual([["Terminal 1", "Terminal 2"], ["Terminal 1", "Terminal 3"]]);
    const windings = windingsOf(7);
    expect(bench.answer("pairs", windings.map(([a, b]) => `${b}-${a}`).reverse().join(", "))).toBe(true);
    expect(bench.answer("pairs", "1-2, 3-4, 5-6")).toBe(windings.every(([a, b]) => Math.abs(a - b) === 1 && Math.min(a, b) % 2 === 1));
    for (const side of [0, 1]) expect(bench.answer("starts", windings.map((w) => w[side]).join(", "))).toBe(true);
    expect(bench.answer("starts", [windings[0][0], windings[1][0], windings[2][1]].join(", "))).toBe(false);
  });

  it("reads 4.70 Ω between two stator lines, and says what one phase is", () => {
    const bench = work(tests).test("resistance").power().set("v", 14.1).record();
    near(Number(bench.now.rows[0].data.vdc) / Number(bench.now.rows[0].data.idc), 4.7);
    expect(bench.answer("phase", "7.05")).toBe(true);
    expect(bench.answer("hot", "8.4")).toBe(true);
    expect(bench.part.steps.join(" ")).toContain("holds for the delta stator only; for the star rotor the phase value is half");
    // A star winding: half the reading.
    bench.power().choose("winding", "rotor").set("v", 0).power().set("v", 9).record();
    near(Number(bench.now.rows[0].data.vdc) / Number(bench.now.rows[0].data.idc), 3.019);
    expect(bench.answer("phase", "1.51")).toBe(true);
    expect(bench.answer("hot", "1.8")).toBe(true);
    bench.set("v", 25);
    expect(bench.state.fault?.code).toBe("machine-overcurrent");
  });

  it("finds the ratio and the rotor EMF", () => {
    const bench = work(tests).test("ratio").power().set("v", 380).record();
    near(Number(bench.now.rows[0].data.v12), 314.5);
    expect(bench.answer("k", "1.21")).toBe(true);
    expect(bench.answer("e2", "314")).toBe(true);
  });
});

describe("starting on the bench", () => {
  it("shows the surge without tripping, and then the running motor", () => {
    const bench = work(start).power();
    expect(bench.state.powered).toBe(true);
    near(bench.meters().motor, 25.7);
    near(bench.meters().i1, 2.63);
    bench.record().power().choose("method", "stardelta").power();
    near(bench.meters().motor, 8.57);
    near(bench.meters().i1, 0.884);
    bench.flip("run-stardelta").record();
    near(bench.meters().i1, 2.63);
    // Both readings stay in the one table, each saying its method.
    expect(bench.now.rows.map((r) => r.data.method)).toEqual(["Direct on line", "Star-delta switch"]);
    expect(bench.answer("sup", "0.333")).toBe(true);
  });

  it("will not switch on with the changeover already in its running position", () => {
    const bench = work(start).choose("method", "stardelta").flip("run-stardelta").power();
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "switches-open"]);
    bench.flip("run-stardelta").power();
    expect(bench.state.powered).toBe(true);
  });

  it("allows rotor resistance only once the rotor has been identified", () => {
    const bench = work(start).choose("method", "rotor").power();
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "motor-not-identified"]);
    expect(bench.answer("rotor", "cage")).toBe(false);
    expect(bench.power().state.powered).toBe(false);
    expect(bench.answer("rotor", "wound")).toBe(true);
    bench.power();
    near(bench.meters().torque, 41.1);
    expect(start.nameplate.join()).not.toMatch(/slip ring|Rotor/i);
  });
});

describe("no load, blocked rotor and load", () => {
  it("runs the no-load test, and its results by the manual's method", () => {
    const bench = work(performance).power().set("v", 380).record();
    near(bench.meters().w1 + bench.meters().w2, 219);
    const method = excitingByManual();
    // The manual's method is approximate: within 10 % of the model's own 3900 and 240.
    expect(bench.answer("rc", "3900")).toBe(true);
    expect(bench.answer("xm", "240")).toBe(true);
    expect(bench.answer("rc", method.rc.toFixed(0))).toBe(true);
    expect(bench.answer("mech", "61")).toBe(true);
    bench.set("v", 20);
    expect(bench.meters().speed).toBe(0);
    expect(bench.state.powered).toBe(true);
  });

  it("runs the blocked-rotor test up to 1.2 of rated current, and trips beyond 1.25", () => {
    const bench = work(performance).test("blocked").power().set("v", 88);
    expect(bench.state.powered).toBe(true);
    bench.set("v", 95);
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "machine-overcurrent"]);
    const by = seriesByManual();
    near(by.r, 15.0);
    near(by.x, 20.7);
    // Within 10 % of the parameters the model is built on.
    expect(bench.power().state.fault?.code).toBe("supply-not-zero");
    expect(bench.set("v", 0).power().answer("r2", "7.2")).toBe(true);
    expect(bench.answer("x1", "10.5")).toBe(true);
  });

  it("loads the motor with the generator, its meters consistent with the formula", () => {
    const bench = work(performance).test("load").power().set("v", 380).set("rl", 22);
    bench.flip("sw2").record();
    const row = bench.now.rows[0].data;
    const out = Number(row.va) * Number(row.ia) + Number(row.ia) ** 2 * 1.2 + Number(row.if) ** 2 * Number(row.rf) + 80;
    near(out, 2135);
    expect(bench.answer("out", out.toFixed(0))).toBe(true);
    expect(bench.answer("eff", ((100 * out) / (Number(row.w1) + Number(row.w2))).toFixed(1))).toBe(true);
    expect(bench.answer("slip", ((100 * (1500 - Number(row.speed))) / 1500).toFixed(2))).toBe(true);
    bench.set("rl", 15);
    expect(bench.meters().i1).toBeLessThan(6.24);
    bench.set("v", 300);
    expect(bench.state.fault?.code).toBe("machine-overcurrent");
  });

  it("reads nothing with the power off", () => {
    for (const experiment of MOTORS)
      for (const part of experiment.parts) {
        const bench = work(experiment).test(part.id);
        for (const control of part.controls ?? []) bench.set(control.id, control.max);
        for (const meter of Object.values(bench.meters())) expect(meter, `${experiment.id} ${part.id}`).toBe(0);
        expect(bench.record().now.rows).toEqual([]);
      }
  });
});
