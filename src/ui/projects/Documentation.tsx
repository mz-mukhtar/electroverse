import { lazy, Suspense, useState } from "react";
import { DOC_LIMIT, type Docs, type PlacedPart } from "../../core/board";
import { PARTS } from "../../core/parts";
import { description } from "../bench/PartNode";

const Preview = lazy(() => import("./Preview"));

export const FIELDS: [keyof Docs, string][] = [
  ["aim", "Aim"], ["parts", "Parts"], ["steps", "Steps"], ["theory", "Theory"], ["observations", "Observations"],
];

/** The board's parts, as a Markdown list. */
export const partsList = (parts: PlacedPart[]) =>
  parts.map(({ part }) => [`- ${part.id}: ${PARTS[part.type].name}`, description(part)].filter(Boolean).join(", ")).join("\n")
    .slice(0, DOC_LIMIT);

/** The documentation to read, without the parts nobody wrote. */
export function ReadDocs({ docs, parts }: { docs: Docs; parts: PlacedPart[] }) {
  const written = FIELDS.flatMap(([field, label]) => {
    const text = docs[field] ?? partsList(parts);
    return text.trim() ? [{ field, label, text }] : [];
  });
  return (
    <div className="docs">
      {!written.length && <p>No documentation was written.</p>}
      {written.map(({ field, label, text }) => (
        <section key={field}>
          <h3>{label}</h3>
          <div className="preview-text"><Suspense fallback={<p className="loading">Loading…</p>}><Preview text={text} /></Suspense></div>
        </section>
      ))}
    </div>
  );
}

export function Documentation({ docs, board, onChange, locked, writing = {}, onEnter, onLeave }: {
  docs: Docs;
  /** The list made from the board as it is now. */
  board: string;
  onChange: (docs: Docs) => void;
  /** It can be read but not written. */
  locked?: boolean;
  /** On a live board: who else is writing in a field. Nobody can type there meanwhile. */
  writing?: Partial<Record<keyof Docs, string>>;
  onEnter?: (field: keyof Docs) => void;
  onLeave?: (field: keyof Docs) => void;
}) {
  const [reading, setReading] = useState(false);
  return (
    <div className="docs">
      <div className="switch small" role="group" aria-label="Documentation">
        <button aria-pressed={!reading} onClick={() => setReading(false)}>Write</button>
        <button aria-pressed={reading} onClick={() => setReading(true)}>Preview</button>
      </div>
      {!reading && <small>Markdown, as in the manuals: **bold**, - lists, $formulas$.</small>}
      {FIELDS.map(([field, label]) => {
        const text = docs[field] ?? board;
        return (
          <section key={field}>
            <h3 id={`doc-${field}`}>{label}</h3>
            {reading ? (
              <div className="preview-text">
                {text ? <Suspense fallback={<p>Loading…</p>}><Preview text={text} /></Suspense> : <small>Nothing written.</small>}
              </div>
            ) : (
              <textarea aria-labelledby={`doc-${field}`} rows={field === "aim" ? 3 : 6} maxLength={DOC_LIMIT} readOnly={locked || !!writing[field]}
                        onFocus={() => !locked && !writing[field] && onEnter?.(field)} onBlur={() => onLeave?.(field)}
                        value={text} onChange={(e) => onChange({ ...docs, [field]: e.target.value })} />
            )}
            {writing[field] && <small className="writing" role="status">{writing[field]} is writing</small>}
            {field === "parts" && !reading && !locked && !writing.parts && (
              docs.parts === null ? <small>Filled from the board, and follows it until you edit it.</small>
                : <button className="link" onClick={() => onChange({ ...docs, parts: null })}>Fill from the board again</button>
            )}
          </section>
        );
      })}
    </div>
  );
}
