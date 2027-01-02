// Circuit symbols of parts that are not on the bench. The others use the bench's own.

const PATHS = {
  led: "M0 30H20M40 30H60M20 20L40 30L20 40ZM40 20V40M36 15L42 7M42 12V7H37M45 19L51 11M51 16V11H46",
  potentiometer: "M0 30H12M48 30H60M12 22H48V38H12ZM30 0V21M26 14L30 21L34 14",
  // Two windings on a core, the second with a centre tap.
  transformer: "M4 8H20a5 5.5 0 0 1 0 11a5 5.5 0 0 1 0 11a5 5.5 0 0 1 0 11a5 5.5 0 0 1 0 11H4M28 8V52M32 8V52" +
    "M56 8H40a5 5.5 0 0 0 0 11a5 5.5 0 0 0 0 11a5 5.5 0 0 0 0 11a5 5.5 0 0 0 0 11H56M40 30H56",
  loudspeaker: "M0 22H16M0 38H16M16 16H26V44H16ZM26 18L44 6V54L26 42",
  lamp: "M0 30H12M48 30H60M12 30a18 18 0 1 1 36 0a18 18 0 1 1 -36 0M17.3 17.3L42.7 42.7M42.7 17.3L17.3 42.7",
  "d-flip-flop": "M12 4H48V56H12ZM0 18H12M0 42H12M12 37L19 42L12 47M48 18H60M48 42H60",
  counter: "M14 2H46V58H14ZM0 30H14M14 25L21 30L14 35M46 11H60M46 24H60M46 37H60M46 50H60",
  galvanometer: "M0 30H12M48 30H60M12 30a18 18 0 1 1 36 0a18 18 0 1 1 -36 0",
  // The equipment, for the list.
  breadboard: "M4 12H56V48H4ZM4 30H56M10 19h2M19 19h2M28 19h2M37 19h2M46 19h2M10 41h2M19 41h2M28 41h2M37 41h2M46 41h2",
  "power-supply": "M4 12H56V48H4ZM10 18H34V30H10ZM40 24a5 5 0 1 0 10 0a5 5 0 1 0 -10 0M14 40h8M18 36v8M38 40h8",
  "function-generator": "M4 12H56V48H4ZM10 30q7-18 14 0t14 0M44 24a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M44 38a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
  multimeter: "M14 4H46V56H14ZM19 10H41V22H19ZM22 37a8 8 0 1 0 16 0a8 8 0 1 0 -16 0M30 37L35 32M22 51h2M36 51h2",
  oscilloscope: "M3 10H57V50H3ZM8 15H40V45H8ZM8 30q8-20 16 0t16 0M45 20a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M45 32a3 3 0 1 0 6 0a3 3 0 1 0 -6 0",
} as const;

type Letter = [x: number, y: number, text: string];
const LETTERS: Partial<Record<keyof typeof PATHS, Letter[]>> = {
  "d-flip-flop": [[21, 22, "D"], [39, 22, "Q"], [39, 46, "Q̅"]],
  counter: [[38, 15, "Q1"], [38, 28, "Q2"], [38, 41, "Q3"], [38, 54, "Q4"]],
};

/** One-way, two-way and intermediate, one below the other. */
function Switches() {
  return (
    <>
      <path d="M0 12H20M40 12H60M22 11L39 3" />
      <path d="M0 42H20M40 34H60M40 50H60M22 41L38 35" />
      <path d="M0 72H20M0 88H20M40 72H60M40 88H60M22 72H38M22 88H38" />
      <path className="other" d="M22 73L38 87M22 87L38 73" />
      {[[20, 12], [40, 12], [20, 42], [40, 34], [40, 50], [20, 72], [20, 88], [40, 72], [40, 88]].map(([x, y]) =>
        <circle key={`${x} ${y}`} className="solid" cx={x} cy={y} r="1.8" />)}
    </>
  );
}

/** An ammeter above a voltmeter. */
function Meters() {
  return (
    <>
      <path d="M0 16H8M32 16H40M8 16a12 12 0 1 1 24 0a12 12 0 1 1 -24 0M0 46H8M32 46H40M8 46a12 12 0 1 1 24 0a12 12 0 1 1 -24 0" />
      <text x="20" y="21" className="small">A</text>
      <text x="20" y="51" className="small">V</text>
    </>
  );
}

export type DrawingName = keyof typeof PATHS | "switch" | "ammeter-voltmeter";

export function Drawing({ name, width, height }: { name: DrawingName; width: number; height: number }) {
  return (
    <svg className="icon drawn" viewBox={name === "switch" ? "0 0 60 94" : name === "ammeter-voltmeter" ? "-10 0 60 62" : "0 0 60 60"} width={width} height={height} aria-hidden="true">
      {name === "switch" ? <Switches /> : name === "ammeter-voltmeter" ? <Meters /> : <path d={PATHS[name]} />}
      {name === "galvanometer" && <text x="30" y="37">G</text>}
      {name in PATHS && LETTERS[name as keyof typeof PATHS]?.map(([x, y, text]) => <text key={text} x={x} y={y} className="small">{text}</text>)}
    </svg>
  );
}
