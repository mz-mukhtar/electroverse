// The DC machine model and benches against the values expected of them.
import { describe, expect, it } from "vitest";
import {
  busBar, criticalResistance, generator, idling, magnetised, motor, rising, startingCurrent, type Excitation, type MotorType,
} from "../src/labs/machines/dc";
import { DC_EXPERIMENTS, fieldFor } from "../src/labs/machines/dcBench";
import { near, work } from "./machinesKit";

const [generators, paralleled, motors] = DC_EXPERIMENTS;

describe("DC generator", () => {
  // Terminal voltage at 0, 3, 6 and 9 A, within 2 %.
  it.each([
    ["separate", [220.0, 215.4, 210.7, 206.1]],
    ["shunt", [220.0, 212.7, 205.0, 196.9]],
    ["cumulative", [221.6, 219.4, 217.2, 214.9]],
    ["differential", [217.9, 202.5, 182.1, 144.6]],
    ["series", [undefined, 21.2, 34.3, 45.7]],
  ] as [Excitation, (number | undefined)[]][])("%s excitation, long shunt", (excitation, volts) => {
    volts.forEach((v, i) => {
      const now = generator({ excitation, il: 3 * i, field: 0.934, rf: 231 });
      if (v === undefined) near(now.v, rising(0) - 2); // residual only
      else near(now.v, v, 0.02);
    });
  });

  it("differs with a short shunt", () => {
    const long = generator({ excitation: "cumulative", il: 9, rf: 231 }).v;
    const short = generator({ excitation: "cumulative", il: 9, rf: 231, short: true }).v;
    expect(short).not.toBe(long);
    near(short, long, 0.02);
  });

  it("has hysteresis and residual voltage", () => {
    near(magnetised(0.5, 0) - magnetised(0.5, 1.6), -6 * (1 - 0.5 / 1.6));
    near(magnetised(0, 1.6) - magnetised(0, 0), 6);
    near(magnetised(1.6, 1.6), rising(1.6));
  });

  it("fails to build up above the critical resistance, or with its field reversed", () => {
    near(criticalResistance(), 620);
    expect(generator({ excitation: "shunt", il: 0, rf: 600 }).built).toBe(true);
    for (const now of [generator({ excitation: "shunt", il: 0, rf: 640 }), generator({ excitation: "shunt", il: 0, rf: 231, reversed: true })]) {
      expect(now.built).toBe(false);
      expect(now.v).toBeLessThan(10);
    }
  });

  it("never has a field below none, and takes the highest voltage that fits", () => {
    const collapsed = generator({ excitation: "differential", il: 20, rf: 231 });
    expect(collapsed.v).toBeGreaterThanOrEqual(0);
    const built = generator({ excitation: "shunt", il: 0, rf: 231 });
    near(built.v, 220);
    near(built.if, built.v / 231);
  });

  it("holds its voltage by more field", () => {
    near(generator({ excitation: "separate", il: 9, field: fieldFor("separate", 220, 9) }).v, 220);
    near(fieldFor("separate", 220, 9), 1.109);
    // A shunt machine cannot give 220 V at full load, with no rheostat left.
    expect(generator({ excitation: "shunt", il: 9, rf: 220 }).v).toBeLessThan(210);
    near(generator({ excitation: "shunt", il: 9, rf: 200 / fieldFor("shunt", 200, 9) }).v, 200);
  });
});

describe("DC motor", () => {
  it.each([
    ["shunt", 1500, 1451, 12.27], ["cumulative", 1494, 1366, 12.95], ["differential", 1505, 1545, 11.45],
  ] as [MotorType, number, number, number][])("%s", (type, idle, full, torque) => {
    near(motor({ type, field: 0.883, ia: 0.55 }).rpm, idle, 0.02);
    near(motor({ type, field: 0.883, ia: 9 }).rpm, full, 0.02);
    near(motor({ type, field: 0.883, ia: 9 }).torque, torque, 0.02);
  });

  it("runs slower with resistance in its armature, and surges without a starter", () => {
    near(motor({ type: "shunt", field: 0.883, ia: 9, extra: 5 }).rpm, 1136);
    near(startingCurrent(0), 182);
    expect(startingCurrent(10.9)).toBeLessThanOrEqual(18.05);
    expect(startingCurrent(10)).toBeGreaterThan(18.05);
  });

  it("idles at rated speed on its no-load current", () => {
    const now = idling(220, 0.883);
    near(now.ia, 0.55);
    near(now.rpm, 1500);
  });
});

describe("generators on a bus bar", () => {
  const closed = { reversed: false, sw1: true, sw2: true };
  it("share a load, and circulate when their EMFs differ", () => {
    const at = busBar({ ...closed, e1: 230, e2: 230, load: 25 });
    near(at.v, 224.2);
    near(at.i1, 4.83);
    near(at.i2, 4.14);
    const idle = busBar({ ...closed, e1: 230, e2: 220 });
    near(idle.i1, 3.85);
    near(idle.i2, -3.85);
  });

  it("are matched, paralleled and the load moved across", () => {
    const bench = work(paralleled).power().set("e1", 230).flip("sw1").set("e2", 230);
    near(bench.meters().vsw, 0);
    bench.flip("sw2");
    near(bench.meters().i2, 0);
    bench.flip("sw3").set("e2", 242.9).record();
    expect(Math.abs(bench.meters().i1)).toBeLessThan(0.05);
    bench.flip("sw1");
    expect(bench.state.powered).toBe(true);
    near(bench.meters().il, bench.meters().i2);
    expect(bench.answer("i1", "4.83")).toBe(true);
    expect(bench.answer("i2", "4.14")).toBe(true);
    expect(bench.answer("circ", "3.85")).toBe(true);
    expect(bench.answer("float", "243")).toBe(true);
  });

  it("trips with G2's polarity reversed", () => {
    const bench = work(paralleled).choose("polarity", "reversed").power().set("e1", 230).flip("sw1").set("e2", 230);
    near(bench.meters().vsw, -460);
    bench.flip("sw2");
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "parallel-polarity"]);
  });

  it("wants its switches open before the prime movers start", () => {
    expect(work(paralleled).flip("sw1").power().state.fault?.code).toBe("switches-open");
  });
});

describe("the DC benches", () => {
  it("measure the windings", () => {
    const bench = work(generators).power().set("va", 9).record();
    near(Number(bench.now.rows[0].data.vdc) / Number(bench.now.rows[0].data.idc), 1.006);
    expect(bench.answer("r75", "1.2")).toBe(true);
    bench.set("va", 12);
    expect(bench.state.fault?.code).toBe("machine-overcurrent");
  });

  it("remember the field through the open-circuit test", () => {
    const bench = work(generators).test("occ").power();
    near(bench.meters().ea, 6);
    bench.set("if", 1.68).record().set("if", 0).record();
    near(bench.meters().ea, 12);
    expect(bench.now.rows.map((r) => r.data.branch)).toEqual(["rising", "falling"]);
    near(Number(bench.now.rows[0].data.ea), 264);
    expect(bench.answer("residual", "12")).toBe(true);
    expect(bench.answer("critical", "580")).toBe(true);
  });

  it("build up a shunt generator and mark its regulation from the readings", () => {
    const bench = work(generators).test("external").choose("excitation", "shunt").power();
    expect(bench.meters().v).toBeLessThan(10);
    bench.set("rh", 11).record().set("il", 9).record();
    near(bench.meters().v, 197, 0.02);
    const [none, full] = bench.now.rows.map((r) => Number(r.data.v));
    expect(bench.answer("reg", ((100 * (none - full)) / full).toFixed(1))).toBe(true);
    // A change of connection clears the table.
    bench.power().choose("excitation", "differential");
    expect(bench.now.rows).toEqual([]);
  });

  it("will not start with the load on", () => {
    const bench = work(generators).test("external").set("il", 5).power();
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "supply-not-zero"]);
  });

  it("trips a motor started without resistance, and not through a starter", () => {
    const direct = work(motors).choose("starter", "none").power();
    expect([direct.state.powered, direct.state.fault?.code]).toEqual([false, "machine-start-current"]);
    expect(direct.state.fault?.text).toContain("182 A");
    const started = work(motors).power();
    expect(started.state.powered).toBe(true);
    near(started.meters().istart, startingCurrent(20));
    started.set("rs", 5).set("rs", 0).record();
    // The first instant has passed: cutting the starter out does not trip.
    expect(started.state.powered).toBe(true);
    near(started.meters().speed, 1500);
    expect(started.answer("direct", "182")).toBe(true);
    expect(started.answer("starter", "10.9")).toBe(true);
    expect(work(motors).set("rs", 10).power().state.fault?.code).toBe("machine-start-current");
    expect(work(motors).set("rs", 11).power().state.powered).toBe(true);
  });

  it("separates the mechanical loss, and trips if the field is lost", () => {
    expect(work(motors).test("noload").set("if", 0).power().state.fault?.code).toBe("machine-overspeed");
    const bench = work(motors).test("noload").power().set("va", 220);
    near(bench.meters().speed, 1500);
    // The intercept of the input, less copper loss, against V²: from two voltages at rated speed.
    const input = (va: number, field: number) => {
      const now = idling(va, field);
      near(now.rpm, 1500, 0.01);
      return [now.eb ** 2, va * now.ia - now.ia ** 2 * 1.2] as const;
    };
    const fieldAt = (va: number) => {
      let low = 0.01, high = 1.5;
      for (let i = 0; i < 40; i++) idling(va, (low + high) / 2).rpm > 1500 ? (low = (low + high) / 2) : (high = (low + high) / 2);
      return low;
    };
    const [x1, y1] = input(120, fieldAt(120)), [x2, y2] = input(220, fieldAt(220));
    near(y1 - (x1 * (y2 - y1)) / (x2 - x1), 60, 0.1);
    bench.set("if", 0.001);
    expect(bench.state.fault?.code).toBe("machine-overspeed");
  });

  it("loads a motor, and marks its speed regulation", () => {
    const bench = work(motors).test("load").power().record().set("ia", 9).record();
    near(bench.meters().speed, 1451, 0.02);
    near(bench.meters().torque, 12.27, 0.02);
    const [idle, full] = bench.now.rows.map((r) => Number(r.data.speed));
    expect(bench.answer("reg", ((100 * (idle - full)) / full).toFixed(2))).toBe(true);
    expect(bench.answer("eb", "207.2")).toBe(true);
    bench.set("ia", 11.5);
    expect(bench.state.fault?.code).toBe("machine-overcurrent");
    // Loaded before switching on: not allowed.
    expect(bench.power().state.fault?.code).toBe("switches-open");
  });

  it("reads nothing with the power off", () => {
    for (const experiment of DC_EXPERIMENTS)
      for (const part of experiment.parts) {
        const bench = work(experiment).test(part.id);
        for (const control of part.controls ?? []) bench.set(control.id, control.max);
        for (const meter of Object.values(bench.meters())) expect(meter, `${experiment.id} ${part.id}`).toBe(0);
        expect(bench.record().now.rows).toEqual([]);
      }
  });
});
