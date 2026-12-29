// The three laboratory waveforms, shared by the oscilloscope and the function
// generator. Teaching illustrations: nothing here comes from ngspice.

export type Wave = "sine" | "square" | "triangle";
export const WAVES: Wave[] = ["sine", "square", "triangle"];

/** Height from -1 to 1, a number of cycles after an upward zero crossing. */
export function waveAt(wave: Wave, cycles: number): number {
  const p = cycles - Math.floor(cycles);
  if (wave === "sine") return Math.sin(2 * Math.PI * p);
  if (wave === "square") return p < 0.5 ? 1 : -1;
  return p < 0.25 ? 4 * p : p < 0.75 ? 2 - 4 * p : 4 * p - 4;
}

/** RMS of a wave of peak 1. */
export const RMS: Record<Wave, number> = { sine: Math.SQRT1_2, square: 1, triangle: 1 / Math.sqrt(3) };

/** 1, 2, 5, 10, 20, ... from one power of ten to another. */
export function steps125(from: number, to: number): number[] {
  const found: number[] = [];
  for (let e = Math.floor(Math.log10(from)); e <= Math.ceil(Math.log10(to)); e++)
    for (const m of [1, 2, 5]) {
      const value = Number((m * 10 ** e).toPrecision(3));
      if (value >= from * 0.999 && value <= to * 1.001) found.push(value);
    }
  return found;
}
