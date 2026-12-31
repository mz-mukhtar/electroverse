import { useEffect, useRef } from "react";
import { parseValue } from "../../core/units";

/** Accepts "4.7k", "100n" and the like. Unreadable text is ignored. */
export function ValueInput({ label, value, onChange }: {
  label: string; value: number; onChange: (value: number) => void;
}) {
  const box = useRef<HTMLInputElement>(null);
  // Someone else on a live board may change it, which must not disturb what is being typed here.
  useEffect(() => {
    if (box.current && box.current !== document.activeElement) box.current.value = String(value);
  }, [value]);
  return (
    <label>
      {label}{" "}
      <input
        ref={box}
        defaultValue={String(value)}
        onChange={(e) => {
          const parsed = parseValue(e.target.value);
          if (parsed !== undefined && parsed !== value) onChange(parsed);
        }}
        onBlur={(e) => (e.target.value = String(value))}
      />
    </label>
  );
}
