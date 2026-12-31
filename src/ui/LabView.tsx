import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from "react";
import type { Expected, Experiment, Setup, ViewTab } from "../core/experiment";
import { PARTS } from "../core/parts";
import { format } from "../core/units";
import { Bench, inOpenLab, type Board, type Mode } from "./bench/Bench";
import { CircuitDrawing } from "./bench/CircuitDrawing";
import { CONTENT, type Content } from "./experiment/content";
import type { View } from "./experiment/Layout";
import { Manual } from "./experiment/Manual";
import { hrefOf } from "./links";
import { openInLab } from "./projects/scratch";

// Markdown and the formula fonts are only downloaded for a written manual page.
const ContentManual = lazy(() => import("./experiment/ContentManual"));

const Note = ({ text }: { text: string }) => <p className="note" role="note"><strong>Note:</strong> {text}</p>;

const drawn = ({ setups }: Experiment, { circuits }: Content) =>
  circuits ? circuits.map((id) => setups.find((s) => s.id === id)!) : setups;

/** What has to be set, and where to look, for one calculated value. */
export function settingOf(setup: Setup, { set = {}, analysis, measure, adjust }: Expected): string {
  const values = Object.entries(set).map(([id, value]) => {
    const part = setup.circuit.parts.find((p) => p.id === id);
    if (typeof value === "string") return `${id} = ${value}`;
    return `${id} = ${format(value, part ? PARTS[part.type].fields[0].unit : "")}`;
  });
  if (measure.at !== undefined) {
    const sweep = (analysis ?? setup.circuit.analysis).type === "ac";
    values.push(sweep ? `f = ${format(measure.at, "Hz")}` : `t = ${format(measure.at, "s")}`);
  }
  if (adjust) {
    const [letter, unit] = adjust.until.quantity === "current" ? ["I", "A"] : ["V", "V"];
    values.push(`vary ${adjust.part} until ${letter}(${adjust.until.part}) = ${format(adjust.until.value, unit)}`);
  }
  return values.join(", ");
}

export const unitOf = (e: Expected) => e.unit ?? (e.measure.quantity === "voltage" ? "V" : "A");

export function ExpectedTable({ setup }: { setup: Setup }) {
  if (!setup.expected.length) return <p>This circuit has no calculated readings.</p>;
  return (
    <table>
      <caption>Expected readings (calculated)</caption>
      <thead>
        <tr><th>Reading</th><th>Setting</th><th>Expected</th></tr>
      </thead>
      <tbody>
        {setup.expected.map((e) => (
          <tr key={e.label + settingOf(setup, e)}>
            <td>{e.label}</td>
            <td>{settingOf(setup, e) || "as opened"}</td>
            <td>
              {format(e.value, unitOf(e))}
              {e.mismatch && <small> — differs: {e.mismatch}</small>}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/**
 * The bench for one circuit experiment, with its circuits in a drop-down. The
 * student builds each circuit, or has it shown; with `build` off it is shown.
 */
export function ExperimentView({ experiment, extra, build = true }: { experiment: Experiment; extra?: View; build?: boolean }) {
  const [index, setIndex] = useState(0);
  const [mode, setMode] = useState<Mode>(build ? "build" : "show");
  // Each circuit's board, kept while this experiment is open.
  const boards = useRef<Record<string, Board | undefined>>({});
  /** Circuits the student has built and had checked. */
  const [passed, setPassed] = useState<Record<string, boolean>>({});
  // Circuits that have been run, built or shown: only those show their expected readings.
  const [ran, setRan] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState("");
  const setup = experiment.setups[index];
  const key = `${experiment.id}/${setup.id}/${mode}`;
  const keep = useCallback((board?: Board) => { boards.current[key] = board; }, [key]);
  return (
    <Bench
      key={key}
      setup={setup}
      mode={mode}
      onMode={build ? setMode : undefined}
      board={boards.current[key]}
      onBoard={keep}
      passed={passed[setup.id]}
      onPassed={() => setPassed((p) => ({ ...p, [setup.id]: true }))}
      circuits={experiment.setups.map((s) => s.title)}
      circuit={index}
      onCircuit={setIndex}
      onRan={() => setRan((r) => ({ ...r, [key]: true }))}
      note={experiment.note && <Note text={experiment.note} />}
      extra={extra}
      onChangeIt={build && setup.circuit.parts.every(inOpenLab) ? openInLab : undefined}
      place={experiment.id}
      paper={build ? {
        title: experiment.title, circuit: experiment.setups.length > 1 ? setup.title : undefined, notes: { text: notes, onChange: setNotes },
        expected: ran[key] ? <ExpectedTable setup={setup} /> : undefined,
      } : undefined}
      expected={ran[key] ? <ExpectedTable setup={setup} />
        : <p>Expected readings appear {mode === "build" ? "when your circuit has passed the check and you have run it" : "after your first run"}.</p>}
    />
  );
}

/** The page written for an experiment, with the lab's own drawing under Circuit. */
export function WrittenManual({ lab, id, circuit, note }: { lab: string; id: string; circuit: ReactNode; note?: ReactNode }) {
  return (
    <Suspense fallback={<p>Loading the manual…</p>}>
      <ContentManual content={CONTENT[id]} circuit={circuit} note={note} start={hrefOf(lab, id, "experiment")} />
    </Suspense>
  );
}

export function ExperimentContent({ lab, experiment, tab }: { lab: string; experiment: Experiment; tab: ViewTab }) {
  return (
    <>
      {/* A written page puts the note in its column. */}
      {tab === "manual" && !CONTENT[experiment.id] && experiment.note && <Note text={experiment.note} />}
      {tab !== "manual" ? (
        <ExperimentView experiment={experiment} />
      ) : CONTENT[experiment.id] ? (
        <WrittenManual lab={lab} id={experiment.id} note={experiment.note && <Note text={experiment.note} />}
                       circuit={drawn(experiment, CONTENT[experiment.id]).map((s) => <CircuitDrawing key={s.id} setup={s} />)} />
      ) : (
        <Manual aim={experiment.objective}
                sections={experiment.setups.map((s) => ({ title: s.title, steps: s.steps }))}
                start={hrefOf(lab, experiment.id, "experiment")} />
      )}
    </>
  );
}

export function LabView({ lab, experiments, selected, tab = "manual" }: {
  lab: string; experiments: Experiment[]; selected?: string; tab?: ViewTab;
}) {
  const experiment = experiments.find((e) => e.id === selected) ?? experiments[0];
  return <ExperimentContent key={experiment.id} lab={lab} experiment={experiment} tab={tab} />;
}
