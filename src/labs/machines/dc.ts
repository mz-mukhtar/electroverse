// The DC machine: its magnetisation curve, and from it the generator and the
// motor; and two generators in parallel.

import { DC, DC_PARALLEL } from "./ratings";

/** The rising branch of the magnetisation curve at rated speed. */
export const rising = (field: number) => DC.mag.e0 + (DC.mag.es * Math.max(0, field)) / (DC.mag.k + Math.max(0, field));

/** The EMF at a speed, on the rising branch. */
export const emf = (field: number, rpm: number = DC.rpm) => rising(field) * (rpm / DC.rpm);

/** The EMF at rated speed of a field that has been as high as `top`: below it, on the falling branch. */
export const magnetised = (field: number, top: number) =>
  field < top ? rising(field) + DC.hysteresis * (1 - Math.max(0, field) / top) : rising(field);

/** The slope of the curve where it starts: a field circuit of more resistance will not build up. */
export const criticalResistance = () => DC.mag.es / DC.mag.k;

/** The field that counts: armature reaction takes some away, and never below none. */
const effective = (field: number, armature: number, series = 0) => Math.max(0, field + series - DC.reaction * armature);

export type Excitation = "separate" | "shunt" | "series" | "cumulative" | "differential";

const seriesSign = (e: Excitation) => (e === "cumulative" ? 1 : e === "differential" ? -1 : 0);
export const selfExcited = (e: Excitation) => e === "shunt" || e === "cumulative" || e === "differential";

export interface Generating {
  excitation: Excitation;
  /** Load current. */
  il: number;
  /** Field current of a separately excited machine. */
  field?: number;
  /** The highest that field current has been, for the falling branch. */
  top?: number;
  /** The whole shunt field circuit of a self-excited machine, winding and rheostat. */
  rf?: number;
  short?: boolean;
  reversed?: boolean;
}

export interface Generated {
  v: number;
  il: number;
  ia: number;
  if: number;
  /** False when a self-excited machine has only its residual voltage. */
  built: boolean;
}

export function generator({ excitation, il, field = 0, top = 0, rf = DC.rsh, short = false, reversed = false }: Generating): Generated {
  // A load takes nothing from a machine with no voltage.
  const dead = { v: 0, il: 0, ia: 0, if: selfExcited(excitation) ? 0 : field, built: false };
  if (excitation === "separate") {
    const v = magnetised(effective(field, il), top && effective(top, il)) - il * DC.ra - DC.brush;
    return v > 0 ? { v, il, ia: il, if: field, built: true } : dead;
  }
  if (excitation === "series") {
    const v = rising(effective(0, il, DC.series * il)) - il * (DC.ra + DC.rse) - DC.brush;
    return v > 0 ? { v, il, ia: il, if: il, built: true } : dead;
  }
  const sign = seriesSign(excitation);
  const compound = sign !== 0;
  /** What the machine gives at its terminals if they are at v: equal to v where it works. */
  const given = (v: number) => {
    const ifield = (v + (compound && short ? il * DC.rse : 0)) / rf;
    const ia = il + ifield;
    const through = short ? il : ia;
    const e = rising(effective(ifield, ia, sign * DC.series * through));
    const drop = compound ? (short ? ia * DC.ra + il * DC.rse : ia * (DC.ra + DC.rse)) : ia * DC.ra;
    return { v: e - drop - DC.brush, ia, if: ifield };
  };
  if (reversed || rf >= criticalResistance()) {
    // Only what the iron remembers.
    const v = DC.mag.e0 - DC.brush - il * (DC.ra + (compound ? DC.rse : 0));
    return v > 0 ? { v, il, ia: il + v / rf, if: v / rf, built: false } : dead;
  }
  // The highest voltage at which what is given is what is there.
  const step = 1;
  let high = 400;
  while (high > 0 && given(high - step).v < high - step) high -= step;
  if (high <= 0) return dead;
  let low = high - step;
  for (let i = 0; i < 50; i++) {
    const middle = (low + high) / 2;
    if (given(middle).v >= middle) low = middle;
    else high = middle;
  }
  const at = given(low);
  return { v: low, il, ia: at.ia, if: at.if, built: true };
}

export type MotorType = "shunt" | "cumulative" | "differential";

export interface Motoring {
  type: MotorType;
  field: number;
  ia: number;
  va?: number;
  /** Resistance added in the armature circuit: a rheostat or a starter. */
  extra?: number;
}

const armatureCircuit = (type: MotorType, extra: number) => DC.ra + (type === "shunt" ? 0 : DC.rse) + extra;

/** A motor drawing `ia`: its back EMF, speed and electromagnetic torque. */
export function motor({ type, field, ia, va = DC.v, extra = 0 }: Motoring) {
  const eb = Math.max(0, va - ia * armatureCircuit(type, extra) - DC.brush);
  const atRated = rising(effective(field, ia, seriesSign(type) * DC.series * ia));
  const rpm = (DC.rpm * eb) / atRated;
  return { eb, rpm, torque: (atRated * ia) / ((2 * Math.PI * DC.rpm) / 60) };
}

/** The current of the first instant, with no back EMF yet. */
export const startingCurrent = (extra: number, type: MotorType = "shunt", va: number = DC.v) =>
  Math.max(0, va - DC.brush) / armatureCircuit(type, extra);

/** Iron loss per volt² of back EMF, from the no-load current at rated voltage and speed. */
const IRON = (() => {
  const eb = DC.v - DC.noLoadIa * DC.ra - DC.brush;
  return (eb * DC.noLoadIa - DC.mechanical) / (eb * eb);
})();

/** A shunt motor with nothing on the shaft: friction grows with speed, iron loss with the back EMF². */
export function idling(va: number, field: number, extra = 0) {
  let ia = DC.noLoadIa;
  for (let i = 0; i < 60; i++) {
    const eb = va - ia * (DC.ra + extra) - DC.brush;
    const next = DC.mechanical / rising(effective(field, ia)) + IRON * Math.max(0, eb);
    ia = (ia + next) / 2;
  }
  const { eb, rpm } = motor({ type: "shunt", field, ia, va, extra });
  // Too little voltage to turn it: no back EMF, and the resistance alone sets the current.
  return eb > 0 ? { ia, rpm, eb } : { ia: Math.max(0, va - DC.brush) / (DC.ra + extra), rpm: 0, eb: 0 };
}

export interface Bus {
  e1: number;
  e2: number;
  reversed: boolean;
  sw1: boolean;
  sw2: boolean;
  /** Load resistance, undefined with the load switch open. */
  load?: number;
}

export function busBar({ e1, e2, reversed, sw1, sw2, load }: Bus) {
  const g2 = reversed ? -e2 : e2;
  const on = [...(sw1 ? [{ e: e1, r: DC_PARALLEL.r1 }] : []), ...(sw2 ? [{ e: g2, r: DC_PARALLEL.r2 }] : [])];
  const v = on.length
    ? on.reduce((sum, s) => sum + s.e / s.r, 0) / on.reduce((sum, s) => sum + 1 / s.r, load ? 1 / load : 0)
    : 0;
  const i1 = sw1 ? (e1 - v) / DC_PARALLEL.r1 : 0;
  const i2 = sw2 ? (g2 - v) / DC_PARALLEL.r2 : 0;
  return {
    v,
    i1,
    i2,
    il: load ? v / load : 0,
    /** Each generator's own terminals, and the voltmeter across G2's open switch. */
    v1: sw1 ? v : e1,
    v2: sw2 ? v : g2,
    sw: sw2 ? 0 : g2 - v,
  };
}
