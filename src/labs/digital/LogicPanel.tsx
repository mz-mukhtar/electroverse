import "./jquery-global";
import { Circuit } from "digitaljs";
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import type { LogicSetup } from "./circuits";
import "./digital.css";
import { table } from "./logic";
import { LogicReport, type Snapshot } from "./LogicReport";
import { Layout, SidePanel } from "../../ui/experiment/Layout";
import { Steps } from "../../ui/experiment/Steps";
import { SheetButton } from "../../ui/print/PrintReport";

/** A copy of the drawing that scales to the paper. */
function pictureOf(holder: HTMLElement): string {
  // DigitalJS makes the element it was given into the paper itself.
  const paper = holder.matches(".joint-paper") ? holder : holder.querySelector<HTMLElement>(".joint-paper");
  if (!paper) return "";
  const copy = paper.cloneNode(true) as HTMLElement;
  const [width, height] = [parseFloat(paper.style.width), parseFloat(paper.style.height)];
  if (width > 0 && height > 0) {
    copy.querySelector("svg")?.setAttribute("viewBox", `0 0 ${width} ${height}`);
    Object.assign(copy.style, { width: `${width}px`, height: "auto", maxWidth: "100%", aspectRatio: `${width} / ${height}` });
  }
  return copy.outerHTML;
}

/** The circuit drawn by DigitalJS: click its inputs to drive it. */
export function Drawing({ setup, onChange, onInput, look }: {
  setup: LogicSetup; onChange?: (outputs: Record<string, string>) => void; onInput?: () => void;
  /** Filled in with a way to take the circuit as it stands, for printing. */
  look?: MutableRefObject<(() => Snapshot) | undefined>;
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
    if (look) {
      look.current = () => ({
        drawing: pictureOf(element),
        inputs: Object.fromEntries(circuit.getInputCells().map((cell) => [String(cell.id), cell.get("outputSignals").out.toBin()])),
        outputs: Object.fromEntries(setup.outputs.map((id) => [id, circuit.getOutput(id).toBin()])),
      });
    }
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
  const look = useRef<() => Snapshot>(undefined);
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
      circuit={<Drawing key={`${setup.id}-${resets}`} setup={setup} look={look}
                        onInput={() => setTried((t) => (t[setup.id] ? t : { ...t, [setup.id]: true }))} />}
      panel={
        <SidePanel
          tabs={[
            { id: "steps", label: "Steps", content: <Steps key={setup.id} steps={setup.steps} /> },
            {
              id: "readings",
              label: "Readings",
              content: (
                <>
                  {!tried[setup.id] ? <p>The table appears after you first change an input.</p> : (
                    <table>
                      <caption>{truth.caption}</caption>
                      <thead><tr>{truth.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                      <tbody>
                        {truth.rows.map((r, i) => <tr key={i}>{r.map((v, k) => <td key={k}>{v}</td>)}</tr>)}
                      </tbody>
                    </table>
                  )}
                  <SheetButton sheet={(signed) => <LogicReport setup={setup} snapshot={look.current!()} {...signed} />} />
                </>
              ),
            },
          ]}
        />
      }
    />
  );
}
