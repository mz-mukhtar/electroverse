const PREFIXES: [number, string][] = [
  [1e9, "G"], [1e6, "M"], [1e3, "k"], [1, ""], [1e-3, "m"], [1e-6, "µ"], [1e-9, "n"], [1e-12, "p"],
];

/** 0.0025, "A" -> "2.5 mA" */
export function format(value: number, unit: string): string {
  // Solver noise around zero is not a reading.
  if (Math.abs(value) < 1e-12) return unit === "°" ? "0°" : unit ? `0 ${unit}` : "0";
  const rounded = Number(value.toPrecision(4));
  // Ratios and angles take no prefix.
  if (unit === "") return `${rounded}`;
  const [scale, prefix] = PREFIXES.find(([s]) => Math.abs(rounded) >= s) ?? PREFIXES[PREFIXES.length - 1];
  return unit === "°" ? `${rounded}°` : `${Number((rounded / scale).toPrecision(4))} ${prefix}${unit}`;
}

const SUFFIXES: Record<string, number> = {
  G: 1e9, M: 1e6, k: 1e3, K: 1e3, "": 1, m: 1e-3, u: 1e-6, "µ": 1e-6, n: 1e-9, p: 1e-12,
};

/** "4.7k" -> 4700. Returns undefined for anything else. */
export function parseValue(text: string): number | undefined {
  const match = /^\s*(-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?)\s*([GMkKmuµnp]?)\s*$/.exec(text);
  if (!match) return undefined;
  const value = Number(match[1]) * SUFFIXES[match[2]];
  return Number.isFinite(value) ? Number(value.toPrecision(12)) : undefined;
}
