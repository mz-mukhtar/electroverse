import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from "@xyflow/react";
import { createContext, useContext, useEffect } from "react";
import { reading } from "../../core/bench";
import type { Part, PartType, SimulationResult } from "../../core/circuit";
import type { Placement } from "../../core/experiment";
import { format } from "../../core/units";

export type PartNodeType = Node<{ part: Part; rotate: NonNullable<Placement["rotate"]> }, "part">;

export const ResultContext = createContext<SimulationResult | undefined>(undefined);

// Clockwise order, so rotating by 90 degrees moves one step along.
const SIDES = [Position.Left, Position.Top, Position.Right, Position.Bottom];
const [LEFT, TOP, RIGHT] = [0, 1, 2];

/** Where each terminal is in the unrotated 60 by 60 box: [x, y, side]. */
type Pins = Record<string, [number, number, number]>;
const ACROSS = (first: string, second: string): Pins => ({ [first]: [0, 30, LEFT], [second]: [60, 30, RIGHT] });

function pinsOf(type: PartType): Pins {
  if (type === "ground") return { gnd: [30, 0, TOP] };
  if (type === "resistor" || type === "capacitor" || type === "inductor") return ACROSS("a", "b");
  return ACROSS("+", "-");
}

const WAVES: Partial<Record<PartType, string>> = {
  step: "M19 37H28V23H41",
  sine: "M19 30q5.5-14 11 0t11 0",
  square: "M19 36V24H30V36H41V24",
  triangle: "M19 30l5.5-7 11 14 5.5-7",
};

function Symbol({ type }: { type: PartType }) {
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
    </>
  );
}

/** The second line of a part's label. */
function description(part: Part): string {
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
        (part.type === "sine" && part.rectify ? ", rectified" : "");
    default: return "";
  }
}

export function PartNode({ id, data: { part, rotate }, selected }: NodeProps<PartNodeType>) {
  const result = useContext(ResultContext);
  const updateInternals = useUpdateNodeInternals();
  useEffect(() => updateInternals(id), [id, rotate, updateInternals]);

  const turns = rotate / 90;
  const shown = result && reading(part, result);
  const vertical = rotate % 180 !== 0;
  return (
    <div className={`part${selected ? " selected" : ""}${vertical ? " vertical" : ""}`}>
      <svg viewBox="0 0 60 60" style={{ transform: `rotate(${rotate}deg)` }}>
        <Symbol type={part.type} />
        {(part.type === "ammeter" || part.type === "voltmeter") && (
          <text x="30" y="36" style={{ transform: `rotate(${-rotate}deg)`, transformOrigin: "30px 30px" }}>
            {part.type === "ammeter" ? "A" : "V"}
          </text>
        )}
      </svg>
      {Object.entries(pinsOf(part.type)).map(([pin, [x, y, side]]) => {
        for (let i = 0; i < turns; i++) [x, y] = [60 - y, x];
        const position = SIDES[(side + turns) % 4];
        const along = position === Position.Left || position === Position.Right ? { top: y } : { left: x };
        return <Handle key={pin} type="source" id={pin} position={position} style={along} />;
      })}
      {part.type !== "ground" && (
        <>
          <span className="label">{part.id} {description(part)}</span>
          {shown && <output className="reading">{shown}</output>}
        </>
      )}
    </div>
  );
}
