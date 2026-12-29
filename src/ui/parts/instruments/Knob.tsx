import { useRef, type KeyboardEvent, type PointerEvent } from "react";

/**
 * A knob to drag (up or right turns it up) or to turn with the arrow keys.
 * Page Up and Page Down go ten steps, Home and End to the ends.
 */
export function Knob({ label, value, min, max, step = 1, text, onChange }: {
  label: string; value: number; min: number; max: number; step?: number;
  /** The setting with its unit, as shown and read aloud. */
  text: string;
  onChange: (value: number) => void;
}) {
  const drag = useRef<{ x: number; y: number; value: number } | undefined>(undefined);
  const count = Math.round((max - min) / step);
  // The whole range is one comfortable pull, but a step never needs less than 1.5 or more than 14 pixels.
  const pixels = Math.min(14, Math.max(1.5, 180 / count));

  function set(next: number) {
    const clean = Number((Math.round((Math.min(max, Math.max(min, next)) - min) / step) * step + min).toFixed(6));
    if (clean !== value) onChange(clean);
  }

  function key(e: KeyboardEvent) {
    const moves: Record<string, number> = {
      ArrowUp: value + step, ArrowRight: value + step, ArrowDown: value - step, ArrowLeft: value - step,
      PageUp: value + 10 * step, PageDown: value - 10 * step, Home: min, End: max,
    };
    if (!(e.key in moves)) return;
    e.preventDefault();
    set(moves[e.key]);
  }

  const move = (e: PointerEvent) => {
    const from = drag.current;
    if (from) set(from.value + (Math.round((from.y - e.clientY + e.clientX - from.x) / pixels)) * step);
  };

  const angle = -135 + (270 * (value - min)) / (max - min);
  return (
    <div className="knob" role="slider" tabIndex={0} aria-label={label} aria-valuemin={min} aria-valuemax={max}
         aria-valuenow={value} aria-valuetext={text} onKeyDown={key}
         onPointerDown={(e) => {
           e.currentTarget.setPointerCapture(e.pointerId);
           drag.current = { x: e.clientX, y: e.clientY, value };
         }}
         onPointerMove={move} onPointerUp={() => (drag.current = undefined)} onPointerCancel={() => (drag.current = undefined)}>
      <span className="name">{label}</span>
      <svg viewBox="-32 -32 64 64" width="56" height="56" aria-hidden="true">
        {Array.from({ length: 11 }, (_, i) => (
          <line key={i} y1="-30" y2="-27" transform={`rotate(${-135 + 27 * i})`} />
        ))}
        <circle r="23" />
        <g transform={`rotate(${angle})`}><line className="pointer" y1="-21" y2="-9" /></g>
      </svg>
      <output>{text}</output>
    </div>
  );
}

/** A knob that clicks through a list of values. */
export function StepKnob<T>({ label, values, value, text, onChange }: {
  label: string; values: readonly T[]; value: T; text: (value: T) => string; onChange: (value: T) => void;
}) {
  return (
    <Knob label={label} min={0} max={values.length - 1} value={values.indexOf(value)} text={text(value)}
          onChange={(i) => onChange(values[i])} />
  );
}

/** A row of buttons, one of them on. */
export function Choice<T extends string | number>({ label, options, value, onChange }: {
  label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      <span className="name" aria-hidden="true">{label}</span>
      <div className="switch small">
        {options.map(([option, name]) => (
          <button key={option} type="button" aria-pressed={option === value} onClick={() => onChange(option)}>{name}</button>
        ))}
      </div>
    </div>
  );
}
