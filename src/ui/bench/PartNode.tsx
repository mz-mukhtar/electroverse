import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from "@xyflow/react";
import { createContext, useContext, useEffect } from "react";
import { reading } from "../../core/bench";
import { PNP, type Part, type PartType, type SimulationResult } from "../../core/circuit";
import type { Placement } from "../../core/experiment";
import { format } from "../../core/units";

export type PartNodeType = Node<{ part: Part; rotate: NonNullable<Placement["rotate"]> }, "part">;

/** Who else has a part selected, on a live board. */
export interface Holder {
  id: number;
  name: string;
  colour: string;
}
export const HoldersContext = createContext<Map<string, Holder[]> | undefined>(undefined);

export const ResultContext = createContext<SimulationResult | undefined>(undefined);

// Clockwise order, so rotating by 90 degrees moves one step along.
export const SIDES = [Position.Left, Position.Top, Position.Right, Position.Bottom];
const [LEFT, TOP, RIGHT, BOTTOM] = [0, 1, 2, 3];

/** The side of a part's square box. */
export const sizeOf = (type: PartType) => (type === "oneshot" ? 120 : type === "timer555" ? 100 : 60);
const isChip = (type: PartType) => type === "timer555" || type === "oneshot";

/** Where each terminal is in the unrotated box: [x, y, side]. */
type Pins = Record<string, [number, number, number]>;
const ACROSS = (first: string, second: string): Pins => ({ [first]: [0, 30, LEFT], [second]: [60, 30, RIGHT] });

function pinsOf(type: PartType): Pins {
  if (type === "ground") return { gnd: [30, 0, TOP] };
  if (type === "diode" || type === "zener") return ACROSS("a", "k");
  if (type === "bjt") return { b: [0, 30, LEFT], c: [40, 0, TOP], e: [40, 60, BOTTOM] };
  if (type === "opamp")
    return { "+": [0, 40, LEFT], "-": [0, 20, LEFT], out: [60, 30, RIGHT], vcc: [30, 0, TOP], vee: [30, 60, BOTTOM] };
  if (type === "timer555")
    return { reset: [30, 0, TOP], vcc: [70, 0, TOP], dis: [0, 20, LEFT], thr: [0, 50, LEFT], trig: [0, 80, LEFT],
             out: [100, 50, RIGHT], gnd: [50, 100, BOTTOM], ctrl: [100, 80, RIGHT] };
  if (type === "oneshot")
    return { cext: [20, 0, TOP], rcext: [60, 0, TOP], vcc: [100, 0, TOP], b: [0, 20, LEFT], a1: [0, 60, LEFT], a2: [0, 100, LEFT],
             rint: [120, 20, RIGHT], q: [120, 60, RIGHT], qn: [120, 100, RIGHT], gnd: [60, 120, BOTTOM] };
  if (type === "nand") return { a: [0, 20, LEFT], b: [0, 40, LEFT], out: [60, 30, RIGHT] };
  if (type === "resistor" || type === "capacitor" || type === "inductor") return ACROSS("a", "b");
  return ACROSS("+", "-");
}

/** Where a part's terminals are when it is turned, from the top left corner of its box. */
export function terminalsOf(type: PartType, rotate: number): { pin: string; x: number; y: number; side: number }[] {
  const size = sizeOf(type);
  return Object.entries(pinsOf(type)).map(([pin, [x, y, side]]) => {
    for (let i = 0; i < rotate / 90; i++) [x, y] = [size - y, x];
    return { pin, x, y, side: (side + rotate / 90) % 4 };
  });
}

/** Parts whose symbol does not say by itself which end is positive. */
const MARKED: PartType[] = ["step", "sine", "square", "triangle", "ammeter", "voltmeter"];

/** The names inside a chip's box, with its pin numbers. */
const TIMER: [number, number, string][] = [
  [48, 18, "RST 4"], [74, 18, "VCC 8"], [24, 20, "7 DIS"], [24, 50, "6 THR"], [24, 80, "2 TRG"], [75, 50, "OUT 3"],
  [75, 80, "CTL 5"], [50, 83, "GND 1"],
];
const ONE_SHOT: [number, number, string][] = [
  [26, 18, "Cx 10"], [60, 18, "RCx 11"], [94, 18, "VCC 14"], [21, 32, "5 B"], [23, 60, "3 A1"], [23, 100, "4 A2"],
  [96, 32, "Ri 9"], [98, 60, "Q 6"], [98, 100, "Q̅ 1"], [60, 102, "GND 7"],
];

const WAVES: Partial<Record<PartType, string>> = {
  step: "M19 37H28V23H41",
  sine: "M19 30q5.5-14 11 0t11 0",
  square: "M19 36V24H30V36H41V24",
  triangle: "M19 30l5.5-7 11 14 5.5-7",
};

/** Upright text inside a symbol that may be rotated. */
function Mark({ x, y, turn, children }: { x: number; y: number; turn: number; children: string }) {
  return (
    <text x={x} y={y + 4} style={{ transform: `rotate(${-turn}deg)`, transformOrigin: `${x}px ${y}px` }}>
      {children}
    </text>
  );
}

export function Symbol({ type, pnp, turn }: { type: PartType; pnp: boolean; turn: number }) {
  if (type === "diode" || type === "zener")
    return (
      <>
        <path d="M0 30H20M40 30H60M20 20L40 30L20 40Z" />
        <path d={type === "zener" ? "M35 17L40 20V40L45 43" : "M40 20V40"} />
      </>
    );
  if (type === "bjt")
    return (
      <>
        <circle cx="30" cy="30" r="21" />
        <path d="M0 30H22M22 16V44M22 24L40 12V0M22 36L40 48V60" />
        {/* The emitter arrow points out of an NPN and into a PNP. */}
        <path className="solid" d={pnp ? "M24 37.3L33.5 39.6L29.6 45.4Z" : "M37 46L27.5 43.7L31.4 37.9Z"} />
      </>
    );
  if (type === "opamp")
    return (
      <>
        <path d="M12 6L52 30L12 54ZM0 20H12M0 40H12M52 30H60M30 0V17M30 43V60" />
        <Mark x={19} y={20} turn={turn}>−</Mark>
        <Mark x={19} y={40} turn={turn}>+</Mark>
        {/* The supply pins: plus at the top, minus at the bottom. */}
        <path className="sign" d="M36 7h6M39 4v6M36 53h6" />
      </>
    );
  if (type === "timer555")
    return (
      <>
        <rect x="10" y="10" width="80" height="80" />
        <path d="M30 0V10M70 0V10M0 20H10M0 50H10M0 80H10M90 50H100M90 80H100M50 90V100" />
        {TIMER.map(([x, y, name]) => <Mark key={name} x={x} y={y} turn={turn}>{name}</Mark>)}
      </>
    );
  if (type === "oneshot")
    return (
      <>
        <rect x="10" y="10" width="100" height="100" />
        <path d="M20 0V10M60 0V10M100 0V10M0 20H10M0 60H10M0 100H10M110 20H120M110 60H120M110 100H120M60 110V120" />
        {ONE_SHOT.map(([x, y, name]) => <Mark key={name} x={x} y={y} turn={turn}>{name}</Mark>)}
      </>
    );
  if (type === "nand")
    return (
      <>
        <path d="M0 20H12M0 40H12M52 30H60M12 12H28a18 18 0 0 1 0 36H12Z" />
        <circle cx="49" cy="30" r="3" />
      </>
    );
  if (type === "ground") return <path d="M30 0V30M12 30H48M19 37H41M26 44H34" />;
  if (type === "capacitor") return <path d="M0 30H25M35 30H60M25 16V44M35 16V44" />;
  if (type === "inductor")
    return <path d="M0 30H12a4.5 5 0 0 1 9 0a4.5 5 0 0 1 9 0a4.5 5 0 0 1 9 0a4.5 5 0 0 1 9 0H60" />;
  return (
    <>
      <path d="M0 30H12M48 30H60" />
      {type === "resistor" ? <rect x="12" y="22" width="36" height="16" /> : <circle cx="30" cy="30" r="18" />}
      {type === "vsource" && <path d="M17 30h8M21 26v8M35 30h8" />}
      {WAVES[type] && <path d={WAVES[type]} />}
      {MARKED.includes(type) && <path className="sign" d="M3 20h6M6 17v6" />}
    </>
  );
}

/** A part's symbol on its own, for the palette. */
export function PartIcon({ type, width = 40, height = 24 }: { type: PartType; width?: number; height?: number }) {
  // A chip's pin names cannot be read when it is small, so a plain chip stands for it.
  if (isChip(type) && width < 100)
    return (
      <svg className="icon" viewBox="0 0 60 40" width={width} height={height} aria-hidden="true">
        <path d="M17 5H43V35H17ZM26 5a4 4 0 0 0 8 0M8 11H17M8 20H17M8 29H17M43 11H52M43 20H52M43 29H52" />
      </svg>
    );
  const box = isChip(type) ? `0 0 ${sizeOf(type)} ${sizeOf(type)}` : type === "ground" ? "6 0 48 48" : type === "bjt" || type === "opamp" ? "0 0 60 60" : "0 10 60 40";
  return (
    <svg className="icon" viewBox={box} width={width} height={height} aria-hidden="true">
      <Symbol type={type} pnp={false} turn={0} />
      {(type === "ammeter" || type === "voltmeter") && <text x="30" y="37">{type === "ammeter" ? "A" : "V"}</text>}
    </svg>
  );
}

/** A part's value or model, as its label has it. */
export function description(part: Part): string {
  switch (part.type) {
    case "resistor": return format(part.value, "Ω");
    case "capacitor": return format(part.value, "F");
    case "inductor": return format(part.value, "H");
    case "vsource": return format(part.value, "V");
    case "step": return `${format(part.initial ?? 0, "V")} → ${format(part.value, "V")}`;
    case "sine":
    case "square":
    case "triangle":
      return `${format(part.value, "V")} pk, ${format(part.frequency, "Hz")}` +
        (part.offset ? `, +${format(part.offset, "V")}` : "") +
        (part.type === "square" && part.duty && part.duty !== 50 ? `, ${part.duty}% high` : "") +
        (part.type === "sine" && part.rectify ? ", rectified" : "");
    case "diode":
    case "zener":
    case "bjt":
    case "opamp":
    case "timer555":
    case "nand":
    case "oneshot": return part.model;
    default: return "";
  }
}

export function PartNode({ id, data: { part, rotate }, selected, isConnectable }: NodeProps<PartNodeType>) {
  const result = useContext(ResultContext);
  const holders = useContext(HoldersContext)?.get(id);
  const updateInternals = useUpdateNodeInternals();
  useEffect(() => updateInternals(id), [id, rotate, updateInternals]);

  const shown = result && reading(part, result);
  // Text goes beside a part whose terminals are at the top or bottom.
  const vertical = part.type === "bjt" || part.type === "opamp" || rotate % 180 !== 0;
  const size = sizeOf(part.type);
  return (
    <div className={`part${selected ? " selected" : ""}${isChip(part.type) ? " chip" : vertical ? " vertical" : ""}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} style={{ width: size, height: size, transform: `rotate(${rotate}deg)` }}>
        <Symbol type={part.type} pnp={"model" in part && PNP.includes(part.model)} turn={rotate} />
        {(part.type === "ammeter" || part.type === "voltmeter") && (
          <text x="30" y="36" style={{ transform: `rotate(${-rotate}deg)`, transformOrigin: "30px 30px" }}>
            {part.type === "ammeter" ? "A" : "V"}
          </text>
        )}
      </svg>
      {terminalsOf(part.type, rotate).map(({ pin, x, y, side }) => {
        const position = SIDES[side];
        const along = position === Position.Left || position === Position.Right ? { top: y } : { left: x };
        return <Handle key={pin} type="source" id={pin} position={position} style={along} title={pin} isConnectable={isConnectable} />;
      })}
      {holders && (
        <span className="held" style={{ borderColor: holders[0].colour }}>
          <span className="by" style={{ background: holders[0].colour }}>{holders.map((h) => h.name).join(", ")}</span>
        </span>
      )}
      {part.type !== "ground" && (
        <>
          <span className="label">{part.id} {description(part)}</span>
          {shown && <output className="reading">{shown}</output>}
        </>
      )}
    </div>
  );
}
