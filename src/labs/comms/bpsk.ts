// BPSK over an additive white Gaussian noise channel. Computed here in
// TypeScript: ngspice simulates circuits, not bit streams.

export interface Settings {
  bits: number;
  /** Eb/N0 in decibels: from, to and step. */
  from: number;
  to: number;
  step: number;
  seed: number;
}

export const DEFAULTS: Settings = { bits: 100_000, from: 0, to: 10, step: 1, seed: 1 };

export const MIN_BITS = 100;
export const MAX_BITS = 1_000_000;
export const MAX_POINTS = 41;
/** Bits times points, so that a run stays a matter of seconds. */
export const MAX_WORK = 20_000_000;
export const CONSTELLATION_POINTS = 2000;

/** The problem with these settings, or undefined if they can be run. */
export function problem(s: Settings): string | undefined {
  if (!Number.isInteger(s.bits) || s.bits < MIN_BITS || s.bits > MAX_BITS)
    return `Use a whole number of bits from ${MIN_BITS} to ${MAX_BITS}.`;
  if (![s.from, s.to, s.step].every(Number.isFinite) || s.from < -10 || s.to > 20)
    return "Eb/N0 must be between -10 and 20 dB.";
  if (s.to < s.from) return "The Eb/N0 range must end at or above its start.";
  if (s.step <= 0) return "The Eb/N0 step must be positive.";
  if (!Number.isInteger(s.seed) || s.seed < 0 || s.seed > 0xffffffff) return "The seed must be a whole number, 0 or more.";
  const points = ebn0Points(s).length;
  if (points > MAX_POINTS) return `That is ${points} points; use at most ${MAX_POINTS}.`;
  if (points * s.bits > MAX_WORK) return "Too much to compute: use fewer bits or a larger step.";
  return undefined;
}

export function ebn0Points({ from, to, step }: Settings): number[] {
  const count = Math.floor((to - from) / step + 1e-9) + 1;
  return Array.from({ length: Math.min(count, 10_000) }, (_, i) => Number((from + i * step).toFixed(6)));
}

/** A small seeded generator (mulberry32): the same seed gives the same run. */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pairs of independent standard normal values (Box-Muller, polar form). */
export function gaussian(uniform: () => number): () => number {
  let spare: number | undefined;
  return () => {
    if (spare !== undefined) {
      const value = spare;
      spare = undefined;
      return value;
    }
    let u, v, s;
    do {
      u = 2 * uniform() - 1;
      v = 2 * uniform() - 1;
      s = u * u + v * v;
    } while (s >= 1 || s === 0);
    const scale = Math.sqrt((-2 * Math.log(s)) / s);
    spare = v * scale;
    return u * scale;
  };
}

/** Complementary error function: a series below 2, a continued fraction above. */
export function erfc(x: number): number {
  if (x < 0) return 2 - erfc(-x);
  if (x < 2) {
    let term = x;
    let sum = x;
    for (let n = 1; Math.abs(term) > 1e-17; n++) {
      term *= (-x * x) / n;
      sum += term / (2 * n + 1);
    }
    return 1 - (2 / Math.sqrt(Math.PI)) * sum;
  }
  let tail = 0;
  for (let n = 80; n > 0; n--) tail = n / 2 / (x + tail);
  return Math.exp(-x * x) / (Math.sqrt(Math.PI) * (x + tail));
}

export const fromDecibels = (db: number) => 10 ** (db / 10);

/** 0.5 erfc(sqrt(Eb/N0)), with Eb/N0 given in decibels. */
export const theoretical = (ebn0Db: number) => 0.5 * erfc(Math.sqrt(fromDecibels(ebn0Db)));

const Z95 = 1.959963984540054;

/** 95% Wilson score interval for `errors` out of `trials`. */
export function wilson(errors: number, trials: number): { low: number; high: number } {
  const p = errors / trials;
  const z2 = Z95 * Z95;
  const centre = p + z2 / (2 * trials);
  const half = Z95 * Math.sqrt((p * (1 - p)) / trials + z2 / (4 * trials * trials));
  const scale = 1 + z2 / trials;
  return {
    low: errors === 0 ? 0 : (centre - half) / scale,
    high: errors === trials ? 1 : (centre + half) / scale,
  };
}

export interface Point {
  ebn0Db: number;
  errors: number;
  bits: number;
  ber: number;
  low: number;
  high: number;
  theory: number;
  /** The first received symbols: [in-phase, quadrature, bit sent]. */
  received: [number, number, 0 | 1][];
}

/**
 * Send `bits` random bits as -1 or +1 (so Eb = 1) through noise of variance
 * N0/2 and decide by the sign. Each Eb/N0 has its own stream from the seed, so
 * a point does not change when the range around it does.
 */
export function simulatePoint(ebn0Db: number, bits: number, seed: number): Point {
  const stream = (Math.imul(seed, 0x9e3779b1) ^ Math.round(ebn0Db * 1000)) >>> 0;
  const uniform = random(stream);
  const normal = gaussian(uniform);
  // Only for drawing: noise in the quadrature arm, which the decision ignores.
  const quadrature = gaussian(random(stream ^ 0x5bd1e995));
  const sigma = Math.sqrt(1 / (2 * fromDecibels(ebn0Db)));
  const received: Point["received"] = [];
  let errors = 0;
  for (let i = 0; i < bits; i++) {
    const bit = uniform() < 0.5 ? 0 : 1;
    const inPhase = (bit ? 1 : -1) + sigma * normal();
    if (inPhase > 0 !== (bit === 1)) errors++;
    if (i < CONSTELLATION_POINTS) received.push([inPhase, sigma * quadrature(), bit]);
  }
  return { ebn0Db, errors, bits, ber: errors / bits, ...wilson(errors, bits), theory: theoretical(ebn0Db), received };
}

export const simulateBpsk = (s: Settings): Point[] => ebn0Points(s).map((db) => simulatePoint(db, s.bits, s.seed));
