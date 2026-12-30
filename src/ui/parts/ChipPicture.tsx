/** The 4029's pins, 1 to 16, with the names of the page's table. */
const PINS = [
  "Preset enable", "Q4", "Preset input 4", "Preset input 1", "Carry in", "Q1", "Carry out", "Ground",
  "Binary / decade", "Up / down", "Q2", "Preset input 2", "Preset input 3", "Q3", "Clock", "Supply",
];

/** Our own drawing of the 16-pin 4029 from above, while there is no photo of it. */
export function ChipPicture() {
  return (
    <svg className="chip-picture" viewBox="0 0 440 282" role="img" aria-label="Drawing of a 16-pin chip marked 4029, from above, with the name of each pin">
      {PINS.map((name, i) => {
        const left = i < 8;
        const y = 30 + 32 * (left ? i : 15 - i);
        return (
          <g key={name}>
            <rect className="pin" x={left ? 136 : 282} y={y - 6} width="22" height="12" />
            <text x={left ? 128 : 312} y={y + 5} textAnchor={left ? "end" : "start"}>{name}</text>
          </g>
        );
      })}
      <path className="package" d="M158 6H206A14 14 0 0 0 234 6H282V276H158Z" />
      <circle className="dot" cx="172" cy="17" r="4" />
      {PINS.map((name, i) => (
        <text key={name} className="number" x={i < 8 ? 166 : 274} y={35 + 32 * (i < 8 ? i : 15 - i)} textAnchor={i < 8 ? "start" : "end"}>{i + 1}</text>
      ))}
      <text className="marking" transform="translate(211 141) rotate(90)" textAnchor="middle">4029</text>
    </svg>
  );
}
