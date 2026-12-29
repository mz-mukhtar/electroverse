import { useState } from "react";
import { BANDS, ohmsOf, TOLERANCES, written } from "./colour";

export function ColourCode() {
  const [bands, setBands] = useState({ first: 4, second: 7, multiplier: 3, tolerance: 0 });
  const [, toleranceColour, percent] = TOLERANCES[bands.tolerance];
  const select = (label: string, key: keyof typeof bands, options: readonly (readonly [string, ...unknown[]])[], from = 0) => (
    <label>
      {label}
      <select value={bands[key]} onChange={(e) => setBands({ ...bands, [key]: Number(e.target.value) })}>
        {options.slice(from).map(([name], i) => <option key={name} value={i + from}>{name}</option>)}
      </select>
    </label>
  );
  return (
    <section className="colour" aria-label="Read the colour code">
      <h2>Read the colour code</h2>
      <svg viewBox="0 0 440 90" role="img" aria-label="A resistor with four colour bands">
        <path className="leg" d="M0 45h70M370 45h70" />
        <rect className="body" x="70" y="14" width="300" height="62" rx="26" />
        <rect x="112" y="14" width="22" height="62" fill={BANDS[bands.first][1]} />
        <rect x="160" y="14" width="22" height="62" fill={BANDS[bands.second][1]} />
        <rect x="208" y="14" width="22" height="62" fill={BANDS[bands.multiplier][1]} />
        <rect x="300" y="14" width="22" height="62" fill={toleranceColour} />
      </svg>
      <div className="choices">
        {/* A first digit of zero is not used. */}
        {select("First band", "first", BANDS, 1)}
        {select("Second band", "second", BANDS)}
        {select("Multiplier", "multiplier", BANDS)}
        {select("Tolerance", "tolerance", TOLERANCES)}
        <strong aria-live="polite">{written(ohmsOf(bands.first, bands.second, bands.multiplier))} ±{percent}%</strong>
      </div>
    </section>
  );
}
