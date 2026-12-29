import { useRef, useState, type PointerEvent } from "react";
import type { Part } from "../../core/circuit";
import { PARTS } from "../../core/parts";
import { description, PartIcon } from "./PartNode";

/** Further than this, a press is a drag. */
const DRAG = 6;

/**
 * The circuit's parts that are not on the board yet. A click or Enter puts one
 * on the board; dragging, by mouse or by touch, puts it where it is dropped.
 */
export function Tray({ parts, onPlace, onDrop }: {
  parts: Part[]; onPlace: (part: Part) => void; onDrop: (part: Part, x: number, y: number) => void;
}) {
  const [drag, setDrag] = useState<{ part: Part; x: number; y: number }>();
  const from = useRef<{ x: number; y: number }>(undefined);
  // The browser still sends a click after a drag.
  const dragged = useRef(false);

  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    from.current = { x: e.clientX, y: e.clientY };
    dragged.current = false;
  };
  const move = (part: Part) => (e: PointerEvent<HTMLElement>) => {
    if (!from.current) return;
    if (!dragged.current && Math.hypot(e.clientX - from.current.x, e.clientY - from.current.y) < DRAG) return;
    if (!dragged.current) e.currentTarget.setPointerCapture(e.pointerId);
    dragged.current = true;
    setDrag({ part, x: e.clientX, y: e.clientY });
  };
  const end = () => {
    from.current = undefined;
    setDrag(undefined);
  };

  return (
    <>
      <h2>Parts for this circuit</h2>
      {parts.length === 0 && <p className="tray-empty">Every part is on the board.</p>}
      <ul className="tray">
        {parts.map((part) => {
          const text = part.type === "ground" ? "Ground" : `${part.id} ${description(part) || PARTS[part.type].name}`;
          return (
            <li key={part.id}>
              <button
                title={`${PARTS[part.type].name}: click it, or drag it to the board`}
                onPointerDown={down}
                onPointerMove={move(part)}
                onPointerUp={(e) => {
                  if (dragged.current) onDrop(part, e.clientX, e.clientY);
                  end();
                }}
                onPointerCancel={() => {
                  dragged.current = false;
                  end();
                }}
                onClick={() => {
                  if (!dragged.current) onPlace(part);
                  dragged.current = false;
                }}
              >
                <PartIcon type={part.type} />
                <span>{text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {drag && (
        <div className="carried" style={{ left: drag.x, top: drag.y }} aria-hidden="true">
          <PartIcon type={drag.part.type} width={60} height={40} />
        </div>
      )}
    </>
  );
}
