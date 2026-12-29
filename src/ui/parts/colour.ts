// The resistor colour code: two digits, a power of ten and a tolerance.

export const BANDS = [
  ["Black", "#111111"], ["Brown", "#7a4a22"], ["Red", "#c62828"], ["Orange", "#ef7d00"], ["Yellow", "#f2d000"],
  ["Green", "#1f8a3b"], ["Blue", "#1f5fc4"], ["Violet", "#7b3fb0"], ["Grey", "#808080"], ["White", "#ffffff"],
] as const;

export const TOLERANCES = [["Gold", "#b8860b", 5], ["Silver", "#c0c0c0", 10], ["None", "none", 20]] as const;

export const ohmsOf = (first: number, second: number, multiplier: number) => (first * 10 + second) * 10 ** multiplier;

export function written(ohms: number): string {
  const [scale, unit] = ohms >= 1e9 ? [1e9, "GΩ"] : ohms >= 1e6 ? [1e6, "MΩ"] : ohms >= 1e3 ? [1e3, "kΩ"] : [1, "Ω"];
  return `${Number((ohms / scale).toFixed(2))} ${unit}`;
}
