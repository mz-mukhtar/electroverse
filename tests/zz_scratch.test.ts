import { it } from "vitest";
import * as m from "../src/labs/machines/induction";
it("p", () => {
  const show = (n: string, v: unknown) => console.log(n, JSON.stringify(v, (_, x) => (typeof x === "number" ? Number(x.toPrecision(5)) : x)));
  show("rated", m.rated()); show("at0487", m.at(380, 0.0487)); show("nl", m.noLoad(380)); show("br", m.blocked(m.blockedAt(4.99)));
  show("bd", m.breakdown(380));
  for (const k of ["dol","stardelta","auto65","auto80","reactor","rotor"] as const) { show(k, m.starting(k)); show(k+" run", m.running(k)); }
  show("rv", m.rotorVoltage(380));
  for (const v of [60, 100, 150, 456]) show("nl"+v, m.noLoad(v));
  for (const r of [undefined, 200, 100, 50, 30, 25, 22, 18, 15]) show("load"+r, m.onLoad(380, r));
});
