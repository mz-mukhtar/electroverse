import { SOURCES, type Analysis, type Part } from "../../core/circuit";
import { ValueInput } from "./ValueInput";

const DEFAULT_TRAN: Analysis = { type: "tran", stop: 5e-3, step: 5e-6 };

interface Props {
  analysis: Analysis;
  parts: Part[];
  onChange: (analysis: Analysis) => void;
}

const sourcesOf = (parts: Part[]) => parts.filter((p) => SOURCES.includes(p.type));

/** The kind of analysis, for the toolbar. */
export function AnalysisSelect({ analysis, parts, onChange }: Props) {
  function select(type: string) {
    const sources = sourcesOf(parts);
    if (type === "op") onChange({ type: "op" });
    if (type === "tran") onChange(DEFAULT_TRAN);
    if (type === "ac")
      onChange({ type: "ac", source: (sources.find((p) => p.type === "sine") ?? sources[0])?.id ?? "",
                 start: 10, stop: 1e6, points: 501, scale: "log" });
  }

  return (
    <label>
      Analysis{" "}
      <select value={analysis.type} onChange={(e) => select(e.target.value)}>
        <option value="op">DC</option>
        <option value="tran">Transient (time)</option>
        <option value="ac">AC sweep (frequency)</option>
      </select>
    </label>
  );
}

/** Its times or frequencies, for the side panel. */
export function AnalysisSettings({ analysis, parts, onChange }: Props) {
  const sources = sourcesOf(parts);
  if (analysis.type === "tran")
    return (
      <>
        <ValueInput label="stop (s)" value={analysis.stop} onChange={(stop) => onChange({ ...analysis, stop })} />
        <ValueInput label="step (s)" value={analysis.step} onChange={(step) => onChange({ ...analysis, step })} />
        <ValueInput label="record from (s)" value={analysis.start ?? 0} onChange={(start) => onChange({ ...analysis, start })} />
      </>
    );
  if (analysis.type === "ac")
    return (
      <>
        <label>
          source{" "}
          <select value={analysis.source} onChange={(e) => onChange({ ...analysis, source: e.target.value })}>
            {!sources.some((p) => p.id === analysis.source) && <option value={analysis.source}>choose…</option>}
            {sources.map((p) => <option key={p.id}>{p.id}</option>)}
          </select>
        </label>
        <ValueInput label="from (Hz)" value={analysis.start} onChange={(start) => onChange({ ...analysis, start })} />
        <ValueInput label="to (Hz)" value={analysis.stop} onChange={(stop) => onChange({ ...analysis, stop })} />
        <ValueInput label="points" value={analysis.points} onChange={(n) => onChange({ ...analysis, points: Math.round(n) })} />
        <label>
          scale{" "}
          <select value={analysis.scale ?? "log"} onChange={(e) => onChange({ ...analysis, scale: e.target.value as "log" | "linear" })}>
            <option value="log">log</option>
            <option value="linear">linear</option>
          </select>
        </label>
      </>
    );
  return null;
}
