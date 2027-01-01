// The slip ring induction motor, from its T equivalent circuit per phase of the
// delta stator: R1 + jX1, then Rc in parallel with jXm, then R2'/s + jX2'.

import { abs, add, c, div, mul, parallel, scale, sub, type C } from "./complex";
import { emf } from "./dc";
import { INDUCTION as M, LOAD_GENERATOR as G } from "./ratings";

const ROOT3 = Math.sqrt(3);

/** Synchronous speed, rpm and rad/s. */
export const NS = (120 * M.f) / M.poles;
export const WS = (2 * Math.PI * NS) / 60;

const Z1 = c(M.r1, M.x1);
const ZM = parallel(c(M.rc), c(0, M.xm));

/** The rotor branch at slip s, with `rext` ohms more in each slip ring's circuit. */
const rotor = (s: number, rext: number) => c((M.r2 + M.rotorFactor * rext) / s, M.x2);

/** Impedance of one phase of the delta stator. */
const phaseImpedance = (s: number, rext: number) => add(Z1, s === 0 ? ZM : parallel(ZM, rotor(s, rext)));

export interface Point {
  s: number;
  rpm: number;
  /** Line voltage and current, and the input. */
  v: number;
  i: number;
  p: number;
  pf: number;
  /** Electromagnetic torque, and the power across the air gap. */
  torque: number;
  gap: number;
  /** Shaft power after friction and windage. */
  out: number;
  /** The rotor current in one slip ring. */
  ir: number;
}

/** One phase of the stator with `v` volts across it, at slip s. */
function phase(v: number, s: number, rext: number) {
  const current = div(c(v), phaseImpedance(s, rext));
  const e = sub(c(v), mul(current, Z1));
  const i2: C = s === 0 ? c(0) : div(e, rotor(s, rext));
  const gap = s === 0 ? 0 : (3 * abs(i2) ** 2 * (M.r2 + M.rotorFactor * rext)) / s;
  return { current, e, i2, gap };
}

/** The motor in delta on a line voltage v, turning at slip s. */
export function at(v: number, s: number, rext = 0): Point {
  const { current, i2, gap } = phase(v, s, rext);
  const i = ROOT3 * abs(current);
  const p = 3 * v * current.re;
  return {
    s,
    rpm: (1 - s) * NS,
    v,
    i,
    p,
    pf: v > 0 && i > 0 ? p / (ROOT3 * v * i) : 0,
    torque: gap / WS,
    gap,
    out: s === 1 ? 0 : (1 - s) * gap - M.mechanical,
    ir: abs(i2) * Math.sqrt(M.rotorFactor),
  };
}

/** The slip, between 0 and `limit`, at which f first stops being negative. */
function solve(f: (s: number) => number, limit: number): number {
  let low = 1e-9, high = limit;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (f(middle) < 0) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

/** The slip of greatest value of `f` between 0 and 1. */
function peak(f: (s: number) => number): number {
  let low = 1e-6, high = 1;
  for (let i = 0; i < 100; i++) {
    const a = low + (high - low) / 3, b = high - (high - low) / 3;
    if (f(a) < f(b)) low = a;
    else high = b;
  }
  return (low + high) / 2;
}

/** The greatest torque and the slip it comes at, motoring. */
export function breakdown(v: number, rext = 0) {
  const s = peak((x) => at(v, x, rext).torque);
  return { s, torque: at(v, s, rext).torque };
}

export const rated = () => at(M.v, solve((s) => at(M.v, s).out - M.watts, breakdown(M.v).s));

/** Running with nothing on the shaft; undefined when the voltage cannot turn it. */
export function noLoad(v: number, rext = 0): Point | undefined {
  if (!(v > 0)) return undefined;
  const most = peak((s) => at(v, s, rext).out);
  return at(v, most, rext).out < 0 ? undefined : at(v, solve((s) => at(v, s, rext).out, most), rext);
}

/** The rotor held. */
export const blocked = (v: number, rext = 0) => at(v, 1, rext);
export const blockedAt = (amps: number) => (M.v * amps) / blocked(M.v).i;

/** The voltage between two slip rings with the rotor open and still. */
export function rotorVoltage(v: number) {
  const e = phase(v, 0, 0).e;
  return (ROOT3 * abs(e)) / Math.sqrt(M.rotorFactor);
}

// Starting.

export type Method = "dol" | "stardelta" | "auto65" | "auto80" | "reactor" | "rotor";

export interface Start {
  /** In the motor's line and in the supply's, and the torque, at standstill. */
  motor: number;
  supply: number;
  torque: number;
}

export function starting(method: Method, v = M.v): Start {
  const direct = blocked(v);
  if (method === "dol") return { motor: direct.i, supply: direct.i, torque: direct.torque };
  if (method === "stardelta") {
    // In star each winding has 1/√3 of the voltage, and the line carries the winding's current.
    const one = phase(v / ROOT3, 1, 0);
    return { motor: abs(one.current), supply: abs(one.current), torque: one.gap / WS };
  }
  if (method === "auto65" || method === "auto80") {
    const k = method === "auto65" ? M.start.taps[0] : M.start.taps[1];
    const one = blocked(k * v);
    return { motor: one.i, supply: k * one.i, torque: one.torque };
  }
  if (method === "reactor") {
    // The delta as its equivalent star, with the reactor in each line.
    const winding = phaseImpedance(1, 0);
    const star = scale(winding, 1 / 3);
    const line = div(c(v / ROOT3), add(star, c(0, M.start.reactor)));
    const across = ROOT3 * abs(mul(line, star));
    return { motor: abs(line), supply: abs(line), torque: blocked(across).torque };
  }
  const one = blocked(v, M.start.rotorResistance);
  return { motor: one.i, supply: one.i, torque: one.torque };
}

/** The same method once the motor is up to speed at no load, in its starting position. */
export function running(method: Method, v = M.v): Point | undefined {
  if (method === "stardelta") {
    const star = noLoad(v / ROOT3);
    return star && { ...star, v, i: star.i / ROOT3 };
  }
  if (method === "auto65" || method === "auto80") return noLoad(v * (method === "auto65" ? M.start.taps[0] : M.start.taps[1]));
  if (method === "rotor") return noLoad(v, M.start.rotorResistance);
  return noLoad(v);
}

// The load test: the motor drives a shunt DC generator.

export interface Loading {
  motor: Point;
  va: number;
  ia: number;
  if: number;
  /** True when the load is more than the motor can turn. */
  stalled: boolean;
}

/** The generator at a speed: self-excited, its voltage settles on the highest that fits. */
function generator(rpm: number, field: number, load: number | undefined) {
  const terminal = (va: number) => {
    const ifield = va / field;
    const ia = load ? va / load : 0;
    return emf(ifield, rpm) - ia * G.ra - va;
  };
  let low = 0, high = 600;
  for (let i = 0; i < 60; i++) {
    const middle = (low + high) / 2;
    if (terminal(middle) > 0) low = middle;
    else high = middle;
  }
  const va = (low + high) / 2;
  const ifield = va / field;
  const ia = load ? va / load : 0;
  // What the shaft must give, as the manual adds it up.
  return { va, ia, if: ifield, takes: va * ia + ia * ia * G.ra + ifield * ifield * field + G.mechanical };
}

/** `load` ohms on the generator, or undefined with its load switch open; `field` ohms in its field circuit. */
export function onLoad(v: number, load: number | undefined, field: number = G.field): Loading {
  const most = peak((s) => at(v, s).out);
  const short = (s: number) => at(v, s).out - generator(at(v, s).rpm, field, load).takes;
  if (!(v > 0) || short(most) < 0) return { motor: at(v, 1), va: 0, ia: 0, if: 0, stalled: v > 0 };
  const s = solve(short, most);
  const made = generator(at(v, s).rpm, field, load);
  return { motor: at(v, s), va: made.va, ia: made.ia, if: made.if, stalled: false };
}

/** The motor's output worked from the generator's meters, as the manual does it. */
export const outputFrom = (va: number, ia: number, ifield: number, field: number) =>
  va * ia + ia * ia * G.ra + ifield * ifield * field + G.mechanical;
