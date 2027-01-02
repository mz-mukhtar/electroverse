import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { reading } from "../../core/bench";
import { same, type Docs } from "../../core/board";
import type { Analysis, Circuit, SimulationResult } from "../../core/circuit";
import { wireKey } from "../../core/compare";
import type { Setup } from "../../core/experiment";
import { PARTS } from "../../core/parts";
import { format } from "../../core/units";
import { description, type PartNodeType } from "../bench/PartNode";
import type { Link } from "../../core/bench";
import { FrequencyResponse, Oscilloscope } from "../plots/Plots";
import { ReadDocs } from "../projects/Documentation";
import { SessionContext } from "../session";
import { CircuitFigure } from "./CircuitFigure";
import "./print.css";

/** What a page adds to the report of its bench. */
export interface Paper {
  title: string;
  /** Which of the experiment's circuits this is. */
  circuit?: string;
  /** The project's documentation. */
  docs?: Docs;
  /** Or notes, written on the page and kept nowhere. */
  notes?: { text: string; onChange: (text: string) => void };
  /** Calculated readings to compare with, once they may be seen. */
  expected?: ReactNode;
}

/** The board at the moment of printing, and the last run. */
export interface Taken {
  nodes: PartNodeType[];
  edges: Link[];
  /** The circuit on the board now. */
  circuit: Circuit;
  /** The circuit that was simulated last, and its result while that is on screen. */
  solved?: Circuit;
  result?: SimulationResult;
  /** The board has been changed since, here or by someone else. */
  old: boolean;
  /** Why the last run gave no result. */
  failure?: string;
  /** The channels on screen. */
  plot?: Setup["plot"];
}

/** The same parts, values, wires and analysis, in whatever order. */
const sameCircuit = (a: Circuit, b: Circuit) => {
  const sorted = ({ parts, wires, analysis }: Circuit) => ({
    parts: [...parts].sort((p, q) => (p.id < q.id ? -1 : 1)), wires: wires.map(wireKey).sort(), analysis });
  return same(sorted(a), sorted(b));
};

/** Why there are no readings to print, or nothing when there are. */
export function whyNoReadings({ circuit, solved, result, old, failure }: Taken): string | undefined {
  if (failure) return `The last run gave no readings. ${failure}`;
  if (!solved) return "The circuit has not been run, so there are no readings.";
  if (old || !result || !sameCircuit(circuit, solved))
    return "The circuit has been changed since it was last run, so its readings are not printed. Run it again for new ones.";
}

function described(analysis: Analysis): string {
  if (analysis.type === "op") return "DC analysis";
  if (analysis.type === "tran") return `Transient analysis, ${format(analysis.start ?? 0, "s")} to ${format(analysis.stop, "s")}`;
  return `AC sweep of ${analysis.source}, ${format(analysis.start, "Hz")} to ${format(analysis.stop, "Hz")}`;
}

function Report({ paper, taken, student, date }: { paper: Paper; taken: Taken; student?: string; date: Date }) {
  const { nodes, edges, circuit, result, plot } = taken;
  const missing = whyNoReadings(taken);
  const rows = missing || !result ? [] : circuit.parts.flatMap((p) => {
    const shown = reading(p, result);
    return shown ? [{ id: p.id, name: PARTS[p.type].name, shown }] : [];
  });
  return (
    <>
      <Heading title={paper.title} which={paper.circuit} student={student} date={date} />
      <section className="whole">
        <h2>Circuit</h2>
        <CircuitFigure nodes={nodes} edges={edges} />
      </section>
      <section>
        <h2>Parts and values</h2>
        <table>
          <thead><tr><th>Part</th><th>Kind</th><th>Value</th></tr></thead>
          <tbody>{circuit.parts.map((p) => <tr key={p.id}><td>{p.id}</td><td>{PARTS[p.type].name}</td><td>{description(p)}</td></tr>)}</tbody>
        </table>
      </section>
      <section>
        <h2>Readings</h2>
        {missing ? <p className="missing">{missing}</p> : result && (
          <>
            <p>{described(circuit.analysis)}, from the simulator.</p>
            {rows.length > 0 && (
              <table>
                <thead><tr><th>Part</th><th>Kind</th><th>Reading</th></tr></thead>
                <tbody>{rows.map((r) => <tr key={r.id}><td>{r.id}</td><td>{r.name}</td><td>{r.shown}</td></tr>)}</tbody>
              </table>
            )}
            {result.type === "tran" && <Oscilloscope result={result} parts={circuit.parts} plot={plot} still />}
            {result.type === "ac" && circuit.analysis.type === "ac" && (
              <FrequencyResponse result={result} parts={circuit.parts} plot={plot} source={circuit.analysis.source} still />
            )}
            {paper.expected}
          </>
        )}
      </section>
      {paper.docs && (
        <section>
          <h2>Documentation</h2>
          {/* The list of parts is above, unless they wrote one of their own. */}
          <ReadDocs docs={{ ...paper.docs, parts: paper.docs.parts ?? "" }} parts={[]} />
        </section>
      )}
      {paper.notes && (
        <section>
          <h2>Notes</h2>
          <p className="plain">{paper.notes.text.trim() || "None."}</p>
        </section>
      )}
      <p className="small">Made with ElectroVerse. Device models are generic and nothing was measured on hardware.</p>
    </>
  );
}

/** Resolves when the page's text and formulas are there to be printed, or after five seconds. */
async function ready(page: HTMLElement) {
  for (let i = 0; i < 100 && page.querySelector(".loading"); i++) await new Promise((done) => setTimeout(done, 50));
  await document.fonts?.ready;
  await new Promise((done) => setTimeout(done, 50));
}

/** Who printed it and when: the student's name, or a line to write it on. */
export interface Signed {
  student?: string;
  date: Date;
}

export const Heading = ({ title, which, student, date }: Signed & { title: string; which?: string }) => (
  <>
    <h1>{title}</h1>
    {which && <p className="which">{which}</p>}
    <p className="who"><span>Name: {student ?? <span className="blank" />}</span><span>Date: {date.toLocaleDateString(undefined, { dateStyle: "long" })}</span></p>
  </>
);

/**
 * Prints one report through the browser's own print, which can also save a PDF.
 * `sheet` is asked when the button is pressed, so that it says what is there
 * then and not what comes after.
 */
export function SheetButton({ sheet, disabled }: { sheet: (signed: Signed) => ReactNode; disabled?: boolean }) {
  const { user } = useContext(SessionContext);
  const [printed, setPrinted] = useState<{ content: ReactNode }>();
  const page = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!printed) return;
    let current = true;
    document.body.classList.add("printing");
    void ready(page.current!).then(() => { if (current) window.print(); });
    // Some browsers go on reading the page after they have said that they are done
    // printing. It goes away at the next thing anyone does, and until then prints again.
    const away = () => setPrinted(undefined);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", away);
    return () => {
      current = false;
      document.body.classList.remove("printing");
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", away);
    };
  }, [printed]);

  return (
    <>
      <button className="print" disabled={disabled} onClick={() => setPrinted({ content: sheet({ student: user?.name, date: new Date() }) })}>
        Print or save as PDF
      </button>
      <small className="print-hint">If the address or date still shows, untick Print headers and footers in the print window.</small>
      {printed && createPortal(
        <article className="paper" ref={page} aria-hidden="true">
          {/* A table by CSS: its empty head and foot are the top and bottom margin of every page. */}
          <div className="sheet">
            <div className="edge head" />
            <div className="row"><div className="cell">{printed.content}</div></div>
            <div className="edge foot" />
          </div>
        </article>, document.body)}
    </>
  );
}

/** The report of a circuit bench: the board as it is now. */
export function PrintButton({ paper, take, disabled }: { paper: Paper; take: () => Taken; disabled?: boolean }) {
  return <SheetButton disabled={disabled} sheet={(signed) => <Report paper={paper} taken={take()} {...signed} />} />;
}
