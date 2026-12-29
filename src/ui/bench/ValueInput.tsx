import { parseValue } from "../../core/units";

/** Accepts "4.7k", "100n" and the like. Unreadable text is ignored. */
export function ValueInput({ label, value, onChange }: {
  label: string; value: number; onChange: (value: number) => void;
}) {
  return (
    <label>
      {label}{" "}
      <input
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
