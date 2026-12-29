import { Handle, Position, useUpdateNodeInternals, type Node, type NodeProps } from "@xyflow/react";
import { createContext, useContext, useEffect } from "react";
import { reading } from "../../core/bench";
import type { Part, SimulationResult } from "../../core/circuit";
import type { Placement } from "../../core/experiment";
import { format } from "../../core/units";

export type PartNodeType = Node<{ part: Part; rotate: NonNullable<Placement["rotate"]> }, "part">;

export const ResultContext = createContext<SimulationResult | undefined>(undefined);

// Clockwise order, so rotating by 90 degrees moves one step along.
const SIDES = [Position.Left, Position.Top, Position.Right, Position.Bottom];

function Symbol({ type }: { type: Part["type"] }) {
  if (type === "ground")
    return <path d="M30 0V20M12 20H48M19 27H41M26 34H34" />;
  return (
    <>
      <path d="M0 20H12M48 20H60" />
      {type === "resistor" ? (
        <rect x="12" y="12" width="36" height="16" />
      ) : (
        <circle cx="30" cy="20" r="18" />
      )}
      {type === "vsource" && <path d="M17 20h8M21 16v8M35 20h8" />}
    </>
  );
}

export function PartNode({ id, data: { part, rotate }, selected }: NodeProps<PartNodeType>) {
  const result = useContext(ResultContext);
  const updateInternals = useUpdateNodeInternals();
  useEffect(() => updateInternals(id), [id, rotate, updateInternals]);

  const turned = (start: number) => SIDES[(start + rotate / 90) % 4];
  const shown = result && reading(part, result);
  return (
    <div className={`part${selected ? " selected" : ""}${rotate % 180 ? " vertical" : ""}`}>
      <svg viewBox="0 0 60 40" style={{ transform: `rotate(${rotate}deg)` }}>
        <Symbol type={part.type} />
        {(part.type === "ammeter" || part.type === "voltmeter") && (
          <text x="30" y="26" style={{ transform: `rotate(${-rotate}deg)`, transformOrigin: "30px 20px" }}>
            {part.type === "ammeter" ? "A" : "V"}
          </text>
        )}
      </svg>
      {part.type === "ground" ? (
        <Handle type="source" id="gnd" position={turned(1)} />
      ) : (
        <>
          <Handle type="source" id={part.type === "resistor" ? "a" : "+"} position={turned(0)} />
          <Handle type="source" id={part.type === "resistor" ? "b" : "-"} position={turned(2)} />
          <span className="label">
            {part.id}
            {part.type === "resistor" && ` ${format(part.value, "Ω")}`}
            {part.type === "vsource" && ` ${format(part.value, "V")}`}
          </span>
          {shown && <output className="reading">{shown}</output>}
        </>
      )}
    </div>
  );
}
