import { useEffect, useRef, useState } from "react";
import type { Setup } from "../../core/experiment";
import { simulate } from "../../core/simulate";
import { format } from "../../core/units";
import { COUNTER } from "./circuits";
import { Drawing } from "./LogicPanel";

/** DigitalJS counts; ngspice works out the ladder's output for that code. */
export function DacCounter({ ladders }: { ladders: Setup[] }) {
  const [ladder, setLadder] = useState(0);
  const [code, setCode] = useState("0000");
  const [volts, setVolts] = useState<number>();
  const [seen, setSeen] = useState<Record<string, number>>({});
  const [error, setError] = useState<string>();
  const latest = useRef("");

  useEffect(() => {
    if (!/^[01]{4}$/.test(code)) return;
    const circuit = structuredClone(ladders[ladder].circuit);
    for (const part of circuit.parts) {
      const bit = /^B([0-3])$/.exec(part.id);
      if (bit && part.type === "vsource") part.value = code[3 - Number(bit[1])] === "1" ? -8 : 0;
    }
    const key = `${ladder}:${code}`;
    latest.current = key;
    setVolts(undefined);
    setError(undefined);
    simulate(circuit).then(
      (result) => {
        if (latest.current !== key || result.type !== "op") return;
        const out = result.terminals["RL.a"];
        setVolts(out);
        setSeen((s) => ({ ...s, [code]: out }));
      },
      (e) => latest.current === key && setError(e instanceof Error ? e.message : String(e)),
    );
  }, [code, ladder, ladders]);

  return (
    <section>
      <h3>With a counter</h3>
      <ol>{COUNTER.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <label>
        Ladder{" "}
        <select value={ladder} onChange={(e) => { setLadder(Number(e.target.value)); setSeen({}); }}>
          {ladders.map((s, i) => <option key={s.id} value={i}>{s.title}</option>)}
        </select>
      </label>
      <Drawing setup={COUNTER} onChange={(outputs) => setCode(outputs.count)} />
      <p role="status">
        Code <strong>{code}</strong>: output <strong>{volts === undefined ? "…" : format(volts, "V")}</strong>{" "}
        <small>(counter by DigitalJS, voltage by the simulator)</small>
      </p>
      {error && <p className="error" role="alert">{error}</p>}
      {Object.keys(seen).length > 1 && (
        <table>
          <caption>Codes counted so far</caption>
          <thead><tr><th>Code</th><th>Output</th></tr></thead>
          <tbody>
            {Object.keys(seen).sort().map((c) => <tr key={c}><td>{c}</td><td>{format(seen[c], "V")}</td></tr>)}
          </tbody>
        </table>
      )}
    </section>
  );
}
