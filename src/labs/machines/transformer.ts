// Transformers, from the T equivalent circuit: series half, exciting branch,
// series half. Voltages and currents are rms; phasors only where they meet.

import { abs, add, c, conj, div, mul, parallel, polar, scale, sub, type C } from "./complex";
import { BANK, COPPER, HOT, PARALLEL, ROOM, TRANSFORMER as T } from "./ratings";

/** Which winding the supply is on. */
export type Side = "hv" | "lv";
export type LoadKind = "r" | "lag" | "lead";

export const RATIO = T.v1 / T.v2;

/** A resistance measured cold, at working temperature. */
export const hot = (cold: number, from = ROOM, to = HOT) => (cold * (COPPER + to)) / (COPPER + from);

/** The circuit at frequency f, as seen from one side, referred to the HV side. */
function circuit(side: Side, f = T.f) {
  const k = f / T.f;
  const hv = c(T.r1, T.x1 * k), lv = c(T.r2, T.x2 * k);
  return {
    near: side === "hv" ? hv : lv,
    far: side === "hv" ? lv : hv,
    exciting: parallel(c(T.rc), c(0, T.xm * k)),
  };
}

/** Volts of the supplied side referred to HV, and currents the other way. */
const turns = (side: Side) => (side === "hv" ? 1 : RATIO);

export interface Test {
  /** Supply voltage, current and power, on the supplied side. */
  v: number;
  i: number;
  p: number;
  pf: number;
}

const measured = (v: number, current: C, side: Side): Test => {
  // v and current are referred to HV; the power is the same on either side.
  const i = abs(current);
  const p = v * current.re;
  return { v: v / turns(side), i: i * turns(side), p, pf: v > 0 && i > 0 ? p / (v * i) : 0 };
};

/** The other winding open. `v2` is the voltage across it. */
export function openCircuit(v: number, side: Side = "hv", f = T.f): Test & { v2: number } {
  const { near, exciting } = circuit(side, f);
  const referred = v * turns(side);
  const current = div(c(referred), add(near, exciting));
  const across = abs(mul(current, exciting));
  return { ...measured(referred, current, side), v2: side === "hv" ? across / RATIO : across };
}

/** The other winding shorted. */
export function shortCircuit(v: number, side: Side = "hv"): Test {
  const { near, far, exciting } = circuit(side);
  const referred = v * turns(side);
  return measured(referred, div(c(referred), add(near, parallel(exciting, far))), side);
}

const ANGLE: Record<LoadKind, number> = { r: 0, lag: Math.acos(0.7), lead: -Math.acos(0.7) };
export const powerFactor = (kind: LoadKind) => (kind === "r" ? 1 : 0.7);

/** The load, referred to HV, that draws `i2` amperes at rated voltage; undefined when open. */
export function loadOf(i2: number, kind: LoadKind): C | undefined {
  if (!(i2 > 0)) return undefined;
  const { near, far, exciting } = circuit("hv");
  const source = scale(div(exciting, add(near, exciting)), T.v1);
  const inside = add(far, parallel(near, exciting));
  const angle = ANGLE[kind];
  // |inside + r∠angle| = |source| / current, solved for r.
  const wanted = abs(source) / (i2 / RATIO);
  const b = inside.re * Math.cos(angle) + inside.im * Math.sin(angle);
  const r = Math.max(0, -b + Math.sqrt(Math.max(0, b * b - abs(inside) ** 2 + wanted ** 2)));
  return c(r * Math.cos(angle), r * Math.sin(angle));
}

export interface Loaded {
  v1: number;
  i1: number;
  p1: number;
  v2: number;
  i2: number;
  p2: number;
}

/** Supplied on HV, with the load that would draw `i2` at rated voltage. */
export function loaded(v1: number, i2: number, kind: LoadKind): Loaded {
  const load = loadOf(i2, kind);
  if (!load) {
    const open = openCircuit(v1);
    return { v1, i1: open.i, p1: open.p, v2: open.v2, i2: 0, p2: 0 };
  }
  const { near, far, exciting } = circuit("hv");
  const branch = add(far, load);
  const current = div(c(v1), add(near, parallel(exciting, branch)));
  const across = sub(c(v1), mul(current, near));
  const out = div(across, branch);
  return {
    v1,
    i1: abs(current),
    p1: v1 * current.re,
    v2: abs(mul(out, load)) / RATIO,
    i2: abs(out) * RATIO,
    p2: abs(out) ** 2 * load.re,
  };
}

/** Regulation: how far the voltage falls under load, as a share of the voltage with none. */
export const regulation = (none: number, full: number) => (none - full) / none;

/** Efficiency at a share `x` of full load, from the two tests, as the manual predicts it. */
export const predicted = (x: number, pf: number, coreLoss: number, copperLoss: number, va = T.va) => {
  const out = x * va * pf;
  return out / (out + coreLoss + x * x * copperLoss);
};
export const bestLoad = (coreLoss: number, copperLoss: number) => Math.sqrt(coreLoss / copperLoss);

/** Core loss at frequency f with V/f kept at its rated value. */
export const coreLoss = (f: number) => T.core.k1 * f + T.core.k2 * f * f;

/** The DC test of one winding, cold. */
export const windingDc = (v: number, side: Side) => ({ v, i: v / T.dc[side] });

// Three identical units as a bank.

export type Winding = "y" | "d";
export interface Connection {
  primary: Winding;
  secondary: Winding;
}
export const connectionOf = (name: string): Connection => ({ primary: name[0] as Winding, secondary: name[1] as Winding });

const ROOT3 = Math.sqrt(3);
export const toPhase = (line: number, w: Winding) => (w === "y" ? line / ROOT3 : line);
export const toLine = (phase: number, w: Winding) => (w === "y" ? phase * ROOT3 : phase);
export const lineCurrent = (phase: number, w: Winding) => (w === "d" ? phase * ROOT3 : phase);
export const phaseCurrent = (line: number, w: Winding) => (w === "d" ? line / ROOT3 : line);

/** The two wattmeters of a three-phase load with a lagging (positive) or leading power factor angle. */
export function twoWattmeters(vLine: number, iLine: number, power: number, leading = false) {
  const apparent = ROOT3 * vLine * iLine;
  const angle = apparent > 0 ? Math.acos(Math.max(-1, Math.min(1, power / apparent))) * (leading ? -1 : 1) : 0;
  const thirty = Math.PI / 6;
  return { w1: vLine * iLine * Math.cos(angle - thirty), w2: vLine * iLine * Math.cos(angle + thirty) };
}

export interface BankReading {
  v1: number;
  vPhase: number;
  i1: number;
  p: number;
  pf: number;
  w1: number;
  w2: number;
  v2: number;
  i2: number;
  p2: number;
}

const bank = (v1: number, vPhase: number, iPhase: number, pPhase: number, on: Winding, v2 = 0, i2 = 0, p2 = 0): BankReading => {
  const i1 = lineCurrent(iPhase, on);
  const p = 3 * pPhase;
  return {
    v1, vPhase, i1, p, v2, i2, p2: 3 * p2,
    pf: v1 > 0 && i1 > 0 ? p / (ROOT3 * v1 * i1) : 0,
    ...twoWattmeters(v1, i1, p),
  };
};

export function bankOpen(v1: number, { primary, secondary }: Connection): BankReading {
  const vPhase = toPhase(v1, primary);
  const one = openCircuit(vPhase);
  return bank(v1, vPhase, one.i, one.p, primary, toLine(one.v2, secondary));
}

export function bankShort(v1: number, { primary }: Connection): BankReading {
  const vPhase = toPhase(v1, primary);
  const one = shortCircuit(vPhase);
  return bank(v1, vPhase, one.i, one.p, primary);
}

/** `share` is the load current at rated voltage, as a share of each unit's LV rating. */
export function bankLoad(v1: number, share: number, kind: LoadKind, { primary, secondary }: Connection): BankReading {
  const vPhase = toPhase(v1, primary);
  const one = loaded(vPhase, share * T.i2, kind);
  return bank(v1, vPhase, one.i1, one.p1, primary, toLine(one.v2, secondary), lineCurrent(one.i2, secondary), one.p2);
}

// Connection groups, from the phasors of the two sets of terminals.

export const GROUPS = { yy: [12, 6], yd: [11, 5, 1, 7] } as const;
export type Family = keyof typeof GROUPS;
export const ALL_GROUPS = [...GROUPS.yy, ...GROUPS.yd];
export const familyOf = (group: number): Family => ((GROUPS.yy as readonly number[]).includes(group) ? "yy" : "yd");
export const groupName = (group: number) => `${familyOf(group) === "yy" ? "Y/Y" : "Y/Δ"} ${group}`;

/** Phasors of U, V, W and u, v, w with u joined to U. LV lags HV by the group × 30°. */
export function terminals(group: number) {
  const hv = BANK.hvStar;
  const lv = familyOf(group) === "yy" ? BANK.lvStar : BANK.lvDelta;
  // A balanced set about its own centre, the first terminal at the top.
  const star = (line: number, turned: number) => [0, 1, 2].map((k) => polar(line / ROOT3, 90 - 120 * k - turned));
  const [U, V, W] = star(hv, 0);
  const own = star(lv, 30 * group);
  const [u, v, w] = own.map((p) => add(U, sub(p, own[0])));
  return { U, V, W, u, v, w, hv, lv };
}

/** What the voltmeter reads between LV and HV terminals, U and u joined. */
export function groupVoltages(group: number) {
  const t = terminals(group);
  return {
    hv: t.hv,
    lv: t.lv,
    vV: abs(sub(t.v, t.V)),
    vW: abs(sub(t.v, t.W)),
    wV: abs(sub(t.w, t.V)),
    wW: abs(sub(t.w, t.W)),
  };
}

/** The DC kick: closing the primary switch moves the secondary meter up when terminal 1 is X1. */
export const dcKick = (reversed: boolean) => (reversed ? -1 : 1);
/** The AC check with one side of each winding joined: less than V1 when terminal 1 is X1. */
export const acPolarity = (v1: number, reversed: boolean) => (reversed ? v1 + v1 / RATIO : v1 - v1 / RATIO);

// Two transformers in parallel, referred to the load side.

export interface Pair {
  tapped: boolean;
  reversed: boolean;
  sw2: boolean;
  /** Load resistance on the LV side; undefined with no load connected. */
  load?: number;
  bus: number;
}

export function paralleled({ tapped, reversed, sw2, load, bus }: Pair) {
  const unit = (r: number, x: number, [high, low]: readonly [number, number], sign = 1) => {
    const a = high / low;
    return { e: c((sign * bus) / a), z: c(r / (a * a), x / (a * a)) };
  };
  const a = unit(PARALLEL.a.r, PARALLEL.a.x, PARALLEL.a.ratio);
  const b = unit(PARALLEL.b.r, PARALLEL.b.x, tapped ? PARALLEL.b.tapped : PARALLEL.b.equal, reversed ? -1 : 1);
  const admittance = (z: C) => div(c(1), z);
  const on = sw2 ? [a, b] : [a];
  const feed = on.reduce((sum, s) => add(sum, div(s.e, s.z)), c(0));
  const total = on.reduce((sum, s) => add(sum, admittance(s.z)), c(load ? 1 / load : 0));
  const v = div(feed, total);
  const current = (s: typeof a) => div(sub(s.e, v), s.z);
  const ia = abs(current(a));
  return {
    v: abs(v),
    ia,
    ib: sw2 ? abs(current(b)) : 0,
    il: load ? abs(v) / load : 0,
    /** The voltmeter across the open switch. */
    sw2: sw2 ? 0 : abs(sub(b.e, v)),
  };
}

/** Apparent power drawn, for a report of how the load is shared. */
export const phasorPower = (v: C, i: C) => mul(v, conj(i));
