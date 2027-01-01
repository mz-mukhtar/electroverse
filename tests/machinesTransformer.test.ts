// The transformer models and benches against the values expected of them.
import { describe, expect, it } from "vitest";
import { showsMethod } from "../src/labs/machines/bench";
import { TRANSFORMERS, shiftedVoltage } from "../src/labs/machines/transformerBench";
import {
  acPolarity, ALL_GROUPS, bankLoad, bankOpen, bankShort, bestLoad, connectionOf, coreLoss, groupVoltages, hot, loaded, openCircuit,
  paralleled, predicted, regulation, shortCircuit, windingDc, type LoadKind,
} from "../src/labs/machines/transformer";
import { near, work } from "./machinesKit";

const [single, three, groups, parallel] = TRANSFORMERS;

/** The supply voltage on HV that gives this short-circuit current. */
const shortAt = (amps: number) => {
  const one = shortCircuit(1);
  return shortCircuit(amps / one.i);
};

describe("single-phase transformer", () => {
  it("open circuit at rated voltage", () => {
    const at = openCircuit(220);
    near(at.v2, 109.8);
    near(at.i, 0.229);
    near(at.p, 20.0);
    near(at.pf, 0.397);
  });

  it("gives the same losses supplied from the low-voltage side", () => {
    const low = openCircuit(110, "lv");
    near(low.p, 20.0);
    near(low.i, 2 * 0.229);
    near(low.v2, 2 * 109.8);
  });

  it("short circuit at rated current", () => {
    const at = shortAt(4.545);
    near(at.v, 13.36);
    near(at.p, 35.1);
    const low = shortCircuit(at.v / 2, "lv");
    near(low.i, 2 * 4.545);
    near(low.p, 35.1);
  });

  it.each([
    ["r", 105.84, 94.6, 3.6],
    ["lag", 103.24, 92.2, 6.0],
    ["lead", 110.83, 92.8, -0.9],
  ] as [LoadKind, number, number, number][])("under a %s load drawing 9.09 A", (kind, v2, efficiency, fall) => {
    const at = loaded(220, 9.09, kind);
    near(at.i2, 9.09);
    near(at.v2, v2);
    near((100 * at.p2) / at.p1, efficiency);
    // A regulation is a small difference, quoted to one place: held to half of that place.
    expect(Math.abs(100 * regulation(openCircuit(220).v2, at.v2) - fall)).toBeLessThan(0.05);
  });

  it("predicts the efficiency at 0.7 power factor from the two tests", () => {
    const core = openCircuit(220).p, copper = shortAt(4.55).p;
    [0.25, 0.5, 0.75, 1].forEach((x, i) => near(100 * predicted(x, 0.7, core, copper), [88.8, 92.4, 93.0, 92.7][i]));
    near(bestLoad(core, copper), 0.755);
  });

  it("separates the core loss, and corrects the winding resistance to 75 °C", () => {
    for (const f of [25, 40, 50, 60]) near(coreLoss(f), 0.28 * f + 0.0024 * f * f);
    near(hot(windingDc(1, "hv").v / windingDc(1, "hv").i), 0.713 * (310 / 260));
    near(hot(0.178), 0.178 * (310 / 260));
    // Both windings, referred to one side, come to the model's 0.85 Ω.
    near(hot(0.713), 0.85);
    near(4 * hot(0.178), 0.85);
  });
});

describe("three-phase transformer", () => {
  it.each([
    ["yy", 380, 380 / 190], ["dd", 220, 220 / 110], ["yd", 380, 380 / 110], ["dy", 220, 220 / 190],
  ])("%s has the ratio that follows from the connection", (name, line, ratio) => {
    const at = bankOpen(line as number, connectionOf(name as string));
    near(at.v1 / at.v2, ratio as number);
  });

  it("star-star at rating takes the expected losses, shared between two wattmeters", () => {
    const open = bankOpen(380, connectionOf("yy"));
    near(open.p, 59.9);
    near(open.w1 + open.w2, open.p);
    // Below half power factor the second wattmeter reads backwards.
    expect(open.w2).toBeLessThan(0);
    const one = bankShort(1, connectionOf("yy"));
    const rated = bankShort(4.545 / one.i1, connectionOf("yy"));
    near(rated.p, 105.3);
    near(rated.w1 + rated.w2, rated.p);
  });

  it("delta-delta takes the same losses at its own voltage", () => {
    near(bankOpen(220, connectionOf("dd")).p, 59.9);
    near(bankOpen(220, connectionOf("dd")).i1, openCircuit(220).i * Math.sqrt(3));
  });

  it("under load gives three times one unit", () => {
    const at = bankLoad(380, 1, "r", connectionOf("yy"));
    near(at.i2, 9.09);
    near(at.v2, 105.84 * Math.sqrt(3));
    near((100 * at.p2) / at.p, 94.6);
    const delta = bankLoad(380, 1, "r", connectionOf("yd"));
    near(delta.i2, 9.09 * Math.sqrt(3));
    near(delta.v2, 105.84);
  });
});

describe("connection groups, from the phasors", () => {
  it.each([
    [12, 2, 190, 190, 329.1, 329.1, 190],
    [6, 2, 190, 570, 502.7, 502.7, 570],
    [11, 380 / 110, 110, 290.0, 395.6, 290.0, 290.0],
    [5, 380 / 110, 110, 478.4, 395.6, 478.4, 478.4],
  ])("group %i", (group, k, lv, vV, vW, wV, wW) => {
    const at = groupVoltages(group);
    near(at.hv / at.lv, k);
    near(at.lv, lv);
    near(at.vV, vV);
    near(at.vW, vW);
    near(at.wV, wV);
    near(at.wW, wW);
  });

  it("tells groups 1 and 7 from 11 and 5", () => {
    const [one, seven, eleven, five] = [1, 7, 11, 5].map(groupVoltages);
    // A lag of 30° mirrors a lead of 30°.
    near(one.vV, eleven.vV);
    near(one.wV, eleven.vW);
    near(seven.wV, five.vW);
    expect(Math.abs(one.wV - eleven.wV)).toBeGreaterThan(50);
    const all = ALL_GROUPS.map((g) => JSON.stringify(groupVoltages(g), (_, v) => (typeof v === "number" ? Math.round(v) : v)));
    expect(new Set(all).size).toBe(ALL_GROUPS.length);
  });

  it("hides the group and marks what the student says it is", () => {
    const bench = work(groups, 2).test("group").choose("mode", "hidden").power().set("v", 380);
    const group = ALL_GROUPS[2];
    near(bench.meters().vW, groupVoltages(group).vW);
    expect(bench.answer("is", String(group === 12 ? 6 : 12))).toBe(false);
    expect(bench.answer("is", String(group))).toBe(true);
    // Another transformer: the readings and the answer go.
    bench.power().send({ type: "renew", seed: 3 });
    expect([bench.now.rows, bench.now.answers]).toEqual([[], {}]);
  });

  it("checks polarity by a DC kick and by an AC voltage", () => {
    near(acPolarity(220, false), 110);
    near(acPolarity(220, true), 330);
    for (const [seed, terminal, way, volts] of [[0, "X1", "up scale", 110], [1, "X2", "backwards", 330]] as const) {
      const bench = work(groups, seed).power().flip("s").record();
      expect(bench.now.rows[0].data.way).toBe(way);
      expect(bench.answer("x", terminal)).toBe(true);
      bench.power().test("ac").power().set("v", 220);
      near(bench.meters().v, volts);
    }
  });
});

describe("transformers in parallel", () => {
  const equal = { tapped: false, reversed: false, bus: 220 };

  it("share a 6.05 Ω load as expected", () => {
    const at = paralleled({ ...equal, sw2: true, load: 6.05 });
    near(at.ia, 9.28);
    near(at.ib, 8.45);
    near(at.il, 17.61);
    near(at.v, 106.5);
  });

  it("on the other tapping show 2 V across SW2 and then circulate", () => {
    near(paralleled({ ...equal, tapped: true, sw2: false }).sw2, 2.0);
    near(paralleled({ ...equal, tapped: true, sw2: true }).ia, 1.28);
    expect(paralleled({ ...equal, sw2: false }).sw2).toBeLessThan(1e-9);
  });

  it("with crossed leads show 220 V across SW2, and closing it trips with an explanation", () => {
    const bench = work(parallel).choose("polarity", "reversed").power();
    near(bench.meters().vsw, 220);
    bench.flip("sw2");
    expect(bench.state.powered).toBe(false);
    expect(bench.state.fault?.code).toBe("parallel-polarity");
    expect(bench.state.fault?.text).toContain("add around the loop");
    expect(bench.now.toggles).toEqual({});
  });

  it("refuses to parallel star-star with star-delta, for the 30° shift", () => {
    const bench = work(parallel).choose("pair", "yd").power();
    near(bench.meters().vsw, shiftedVoltage());
    bench.flip("sw2");
    expect(bench.now.toggles.sw2).toBeFalsy();
    expect(bench.state.powered).toBe(true);
    expect(bench.state.fault?.code).toBe("parallel-phase-shift");
    expect(bench.state.fault?.text).toContain("30°");
  });

  it("records the sharing and marks the student's figures", () => {
    const bench = work(parallel).power();
    bench.flip("sw2").flip("sw3").record();
    expect(bench.now.rows[0].data).toMatchObject({ sw2: "SW2 closed", ia: 9.28, ib: 8.45, il: 17.61 });
    expect(bench.answer("ia", "9.3")).toBe(true);
    expect(bench.answer("ib", "9.3")).toBe(false);
    expect(bench.answer("vsw", "0")).toBe(true);
    expect(bench.answer("circ", "0.02")).toBe(true);
  });

  it("wants SW2 and the load open before SW1 closes", () => {
    const bench = work(parallel).flip("sw2").power();
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "switches-open"]);
  });
});

describe("the bench", () => {
  it("reads zero on every meter with the power off, and records nothing", () => {
    for (const experiment of TRANSFORMERS)
      for (const part of experiment.parts) {
        const bench = work(experiment).test(part.id);
        for (const control of part.controls ?? []) bench.set(control.id, control.max);
        for (const meter of Object.values(bench.meters())) expect(meter, `${experiment.id} ${part.id}`).toBe(0);
        expect(bench.record().now.rows).toEqual([]);
      }
  });

  it("will not switch on until the supply is at zero", () => {
    const bench = work(single).test("oc").set("vh", 220).power();
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "supply-not-zero"]);
    bench.set("vh", 0).power();
    expect(bench.state.powered).toBe(true);
  });

  it("locks the connections and the test while the power is on", () => {
    const bench = work(single).test("sc").power().choose("side", "lv");
    expect([bench.now.options.side, bench.state.fault?.code]).toEqual(["hv", "live-rewiring"]);
    bench.test("load");
    expect([bench.state.part, bench.state.fault?.code]).toEqual(["sc", "live-rewiring"]);
    bench.power().choose("side", "lv");
    expect(bench.now.options.side).toBe("lv");
  });

  it("clears the rows and answers when the connection changes, and only then", () => {
    const bench = work(single).test("oc").power().set("vh", 220).record().set("vh", 110).record();
    expect(bench.now.rows.map((r) => r.data.v1)).toEqual([220, 110]);
    expect(bench.answer("rc", "2420")).toBe(true);
    bench.power().power();
    expect(bench.now.rows).toHaveLength(2);
    bench.send({ type: "delete", no: 1 });
    expect(bench.now.rows.map((r) => r.no)).toEqual([2]);
    bench.power().choose("side", "lv");
    expect([bench.now.rows, bench.now.answers]).toEqual([[], {}]);
  });

  it("opens the breaker above 125 % of rated current, and says why", () => {
    const bench = work(single).test("sc").power().set("vh", 16);
    expect(bench.state.powered).toBe(true);
    bench.set("vh", 18);
    expect([bench.state.powered, bench.state.fault?.code]).toEqual([false, "machine-overcurrent"]);
    expect(bench.state.fault?.text).toContain("125 %");
    for (const meter of Object.values(bench.meters())) expect(meter).toBe(0);
    // The variac is still up: back to zero first.
    expect(bench.power().state.fault?.code).toBe("supply-not-zero");
  });

  it("marks answers within 5 %, or 10 % where the method is approximate", () => {
    const bench = work(single).test("oc").power().set("vh", 220).record();
    expect(bench.answer("rc", "2650")).toBe(true); // 9.5 % high
    expect(bench.answer("rc", "2700")).toBe(false);
    expect(bench.answer("ratio", "2.09")).toBe(true);
    expect(bench.answer("ratio", "2.2")).toBe(false);
    expect(bench.now.answers.ratio.tries).toBe(1);
  });

  it("shows the method after two wrong tries, or when asked", () => {
    const bench = work(single).test("oc");
    const shown = () => showsMethod(bench.now.answers.rc);
    bench.answer("rc", "1");
    expect(shown()).toBe(false);
    bench.answer("rc", "2");
    expect(shown()).toBe(true);
    bench.send({ type: "method", id: "xm" });
    expect(showsMethod(bench.now.answers.xm)).toBe(true);
  });

  it("changes the unmarked unit of both polarity tests together", () => {
    const bench = work(groups, 0).power().flip("s").record();
    bench.power().test("ac").power().set("v", 220).record();
    bench.send({ type: "renew", seed: 1 });
    expect(bench.state.fault?.code).toBe("live-rewiring");
    bench.power().send({ type: "renew", seed: 1 });
    expect([bench.state.parts.dc.seed, bench.state.parts.ac.seed, bench.state.parts.group.seed]).toEqual([1, 1, 0]);
    expect([bench.state.parts.dc.rows, bench.state.parts.ac.rows]).toEqual([[], []]);
  });

  it("works efficiency and regulation from the reading chosen", () => {
    const bench = work(single).test("load").power().set("v", 220).record().set("set", 9.09).record();
    const [none, full] = bench.now.rows.map((r) => r.data);
    near(Number(full.v2), 105.84);
    expect(bench.answer("eff", "94.6")).toBe(true);
    const fall = (100 * (Number(none.v2) - Number(full.v2))) / Number(none.v2);
    expect(bench.answer("reg", fall.toFixed(2))).toBe(true);
    expect(bench.answer("pre25", "88.8")).toBe(true);
    expect(bench.answer("best", "0.755")).toBe(true);
    // Without its reading a mark does not stand.
    bench.send({ type: "delete", no: 2 });
    expect(bench.now.answers.eff.ok).toBeUndefined();
    expect(bench.now.answers.pre25.ok).toBe(true);
  });

  it("runs the three-phase tests", () => {
    const bench = work(three).choose("conn", "yd").power().set("vy", 380).record();
    near(Number(bench.now.rows[0].data.v2), 110);
    expect(bench.answer("k", "3.46")).toBe(true);
    bench.power().test("noload").power().set("vy", 380);
    near(bench.meters().w1 + bench.meters().w2, 59.9);
    bench.power().test("load").power().set("vy", 380).set("share", 1.4);
    expect(bench.state.fault?.code).toBe("machine-overcurrent");
  });
});
