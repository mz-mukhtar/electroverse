import "./jquery-global";
import { Circuit } from "digitaljs";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LogicSetup } from "./circuits";
import "./digital.css";
import { table } from "./logic";

/** The circuit drawn by DigitalJS: click its inputs to drive it. */
export function Drawing({ setup, onChange }: { setup: LogicSetup; onChange?: (outputs: Record<string, string>) => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const report = useRef(onChange);
  report.current = onChange;

  useEffect(() => {
    const element = document.createElement("div");
    holder.current!.appendChild(element);
    const circuit = new Circuit(structuredClone(setup.circuit));
    const paper = circuit.displayOn(element);
    let last = "";
    circuit.on("postUpdateGates", () => {
      const outputs = Object.fromEntries(setup.outputs.map((id) => [id, circuit.getOutput(id).toBin()]));
      const now = JSON.stringify(outputs);
      if (now !== last) {
        last = now;
        report.current?.(outputs);
      }
    });
    circuit.start();
    return () => {
      circuit.shutdown();
      paper.remove();
      element.remove();
    };
  }, [setup]);

  return <div className="djs-holder" ref={holder} />;
}

export function LogicSetups({ setups }: { setups: LogicSetup[] }) {
  const [index, setIndex] = useState(0);
  const setup = setups[index];
  const truth = useMemo(() => table(setup), [setup]);
  return (
    <>
      <nav>
        {setups.map((s, i) => (
          <button key={s.id} aria-pressed={i === index} onClick={() => setIndex(i)}>{s.title}</button>
        ))}
      </nav>
      <ol>{setup.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <Drawing key={setup.id} setup={setup} />
      <table>
        <caption>{truth.caption}</caption>
        <thead><tr>{truth.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
        <tbody>
          {truth.rows.map((r, i) => <tr key={i}>{r.map((v, k) => <td key={k}>{v}</td>)}</tr>)}
        </tbody>
      </table>
    </>
  );
}
