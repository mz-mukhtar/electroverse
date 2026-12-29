import "./jquery-global";
import { Circuit } from "digitaljs";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LogicSetup } from "./circuits";
import "./digital.css";
import { table } from "./logic";
import { Layout, SidePanel } from "../../ui/experiment/Layout";
import { Steps } from "../../ui/experiment/Steps";

/** The circuit drawn by DigitalJS: click its inputs to drive it. */
export function Drawing({ setup, onChange, onInput }: {
  setup: LogicSetup; onChange?: (outputs: Record<string, string>) => void; onInput?: () => void;
}) {
  const holder = useRef<HTMLDivElement>(null);
  const report = useRef(onChange);
  report.current = onChange;
  const touched = useRef(onInput);
  touched.current = onInput;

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
    circuit.on("userChange", () => touched.current?.());
    circuit.start();
    return () => {
      circuit.shutdown();
      paper.remove();
      element.remove();
    };
  }, [setup]);

  return <div className="djs-holder" ref={holder} />;
}

/** The logic circuits to look at, for the manual page. */
export function LogicDrawings({ setups }: { setups: LogicSetup[] }) {
  return (
    <>
      {setups.map((s) => (
        <figure className="drawing logic" key={s.id}>
          <figcaption>{s.title}</figcaption>
          <div inert><Drawing setup={s} /></div>
        </figure>
      ))}
    </>
  );
}

export function LogicSetups({ setups }: { setups: LogicSetup[] }) {
  const [index, setIndex] = useState(0);
  const [resets, setResets] = useState(0);
  // Circuits the student has driven: only those show their tables.
  const [tried, setTried] = useState<Record<string, boolean>>({});
  const setup = setups[index];
  const truth = useMemo(() => table(setup), [setup]);
  return (
    <Layout
      toolbar={
        <>
          <select className="circuits" aria-label="Circuit" value={index} onChange={(e) => setIndex(Number(e.target.value))}>
            {setups.map((s, i) => <option key={s.id} value={i}>{s.title}</option>)}
          </select>
        </>
      }
      actions={<button onClick={() => setResets((n) => n + 1)}>Reset</button>}
      circuit={<Drawing key={`${setup.id}-${resets}`} setup={setup}
                        onInput={() => setTried((t) => (t[setup.id] ? t : { ...t, [setup.id]: true }))} />}
      panel={
        <SidePanel
          tabs={[
            { id: "steps", label: "Steps", content: <Steps key={setup.id} steps={setup.steps} /> },
            {
              id: "readings",
              label: "Readings",
              content: <div data-tour="predict">{!tried[setup.id] ? <p>The table appears after you first change an input.</p> : (
                <table>
                  <caption>{truth.caption}</caption>
                  <thead><tr>{truth.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                  <tbody>
                    {truth.rows.map((r, i) => <tr key={i}>{r.map((v, k) => <td key={k}>{v}</td>)}</tr>)}
                  </tbody>
                </table>
              )}</div>,
            },
          ]}
        />
      }
    />
  );
}
