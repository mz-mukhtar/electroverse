// The virtual bench every machines experiment is worked on.

import { useState, type ComponentType } from "react";
import { errorOf } from "../../core/errors";
import { Layout, SidePanel } from "../../ui/experiment/Layout";
import { Steps } from "../../ui/experiment/Steps";
import { HelpLink } from "../../ui/help/Help";
import { SheetButton } from "../../ui/print/PrintReport";
import {
  askedOf, freshState, loses, readingOf, reduce, showsMethod, shownOf,
  type Action, type Column, type Control, type PartSpec, type PartState, type Reading, type Result, type Row, type State,
} from "./bench";
import type { Experiment } from "./experiment";
import "./machines.css";
import { Graph } from "./Points";
import { MODEL_NOTE } from "./ratings";
import { MachineReport } from "./Report";
import type { Drawn } from "./transformerDiagrams";

export interface Extras extends Drawn {
  reading: Reading;
  rows: Row[];
}

export interface BenchViews {
  Diagram: ComponentType<Drawn & { experiment: string }>;
  /** Pictures that are not the circuit: waveforms, curves, the rotor. */
  Extra?: ComponentType<Extras & { experiment: string }>;
}

export const drawnOf = (part: PartSpec, state: PartState, powered: boolean): Drawn =>
  ({ part: part.id, options: state.options, values: state.values, toggles: state.toggles, seed: state.seed, powered });

export const Nameplate = ({ lines }: { lines: [string, string][] }) => (
  <dl>
    {lines.map(([name, value]) => (
      <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
    ))}
  </dl>
);

/** The columns that some row has a value in. */
export const columnsOf = (part: PartSpec, rows: Row[]): Column[] => part.columns.filter((c) => rows.some((r) => r.data[c.key] !== undefined));

export function Readings({ part, rows, onDelete }: { part: PartSpec; rows: Row[]; onDelete?: (no: number) => void }) {
  const columns = columnsOf(part, rows);
  return (
    <div className="m-scroll">
      <table>
        <caption>{part.label}: readings</caption>
        <thead>
          <tr>
            <th>No.</th>
            {columns.map((c) => <th key={c.key}>{c.label}</th>)}
            {onDelete && <th><span className="m-unseen">Delete</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.no}>
              <td>{row.no}</td>
              {columns.map((c) => <td key={c.key}>{row.data[c.key] ?? ""}</td>)}
              {onDelete && <td><button className="m-delete" aria-label={`Delete reading ${row.no}`} onClick={() => onDelete(row.no)}>×</button></td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A number box that takes effect when left or on Enter, so that a half-typed figure sets nothing. */
function NumberBox({ value, label, onSet }: { value: number; label: string; onSet: (v: number) => void }) {
  const take = (box: HTMLInputElement) => {
    const typed = Number(box.value);
    if (box.value.trim() === "" || !Number.isFinite(typed)) box.value = String(value);
    else if (typed !== value) onSet(typed);
    else box.value = String(value);
  };
  return (
    <input key={value} className="m-number" inputMode="decimal" aria-label={label} defaultValue={value}
           onBlur={(e) => take(e.currentTarget)} onKeyDown={(e) => e.key === "Enter" && take(e.currentTarget)} />
  );
}

const Knob = ({ control, value, onSet }: { control: Control; value: number; onSet: (v: number) => void }) => (
  <div className="m-knob">
    <span>{control.label}{control.unit && ` (${control.unit})`}</span>
    <input type="range" aria-label={`${control.label}, slider`} min={control.min} max={control.max} step={control.step} value={value}
           onChange={(e) => onSet(Number(e.target.value))} />
    <NumberBox value={value} label={control.label} onSet={(v) => onSet(Number(Math.min(control.max, Math.max(control.min, v)).toFixed(6)))} />
  </div>
);

const Fault = ({ fault }: { fault: NonNullable<State["fault"]> }) => (
  <p className="error m-fault" role="alert">
    {errorOf(fault.code) && <strong>{errorOf(fault.code)!.title}. </strong>}
    {fault.text} <HelpLink code={fault.code} />
  </p>
);

const WITHIN = (r: Result) => (r.choices || r.matches ? "" : ` (within ${Math.round((r.tolerance ?? 0.05) * 100)} %)`);

function ResultItem({ result, state, send }: { result: Result; state: PartState; send: (a: Action) => void }) {
  const answer = state.answers[result.id];
  const asked = askedOf(state, result);
  const waiting = !result.matches && result.expected(asked) === undefined;
  return (
    <li>
      <form onSubmit={(e) => { e.preventDefault(); send({ type: "check", id: result.id }); }}>
        <label htmlFor={`answer-${result.id}`}>{result.label}</label>
        {result.perRow && state.rows.length > 0 && (
          <label className="m-from">
            from reading{" "}
            <select aria-label={`Reading used for: ${result.label}`} value={asked.row?.no}
                    onChange={(e) => send({ type: "row", id: result.id, no: Number(e.target.value) })}>
              {state.rows.map((r) => <option key={r.no} value={r.no}>{r.no}</option>)}
            </select>
          </label>
        )}
        <div className="m-entry">
          {result.choices ? (
            <select id={`answer-${result.id}`} value={answer?.text ?? ""} onChange={(e) => send({ type: "answer", id: result.id, text: e.target.value })}>
              <option value="">Choose…</option>
              {result.choices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          ) : (
            <input id={`answer-${result.id}`} inputMode={result.matches ? "text" : "decimal"} value={answer?.text ?? ""}
                   onChange={(e) => send({ type: "answer", id: result.id, text: e.target.value })} />
          )}
          <button type="submit" disabled={!answer?.text.trim() || waiting}>Check</button>
          {result.method && !showsMethod(answer) && (
            <button type="button" className="m-how" onClick={() => send({ type: "method", id: result.id })}>Show the method</button>
          )}
        </div>
      </form>
      {waiting && <p className="m-hint">Record a reading first.</p>}
      {answer?.ok !== undefined && (
        <p role="status" className={answer.ok ? "m-mark m-right" : "m-mark m-wrong"}>
          {answer.ok ? `Correct${WITHIN(result)}.` : "Not yet. Check your working and the units."}
        </p>
      )}
      {result.method && showsMethod(answer) && <p className="m-method">{result.method}</p>}
    </li>
  );
}

export function MachineBench({ experiment, Diagram, Extra, seed }: BenchViews & { experiment: Experiment; seed?: number }) {
  const { parts } = experiment;
  const [state, setState] = useState(() => freshState(parts, seed ?? Math.floor(Math.random() * 1e6)));
  const [tab, setTab] = useState("steps");
  const part = parts.find((p) => p.id === state.part)!;
  const now = state.parts[part.id];
  const { powered } = state;
  const reading = readingOf(part, now, powered);
  const send = (action: Action) => setState((s) => reduce(parts, s, action));

  const options = shownOf(part.options, now.options);
  const toggles = shownOf(part.toggles, now.options);
  const results = shownOf(part.results, now.options);
  const graphs = shownOf(part.graphs, now.options);
  const drawn = drawnOf(part, now, powered);

  function choose(id: string, value: string) {
    if (!powered && loses(part, now, id)
      && !window.confirm("Changing the connection clears this table's readings and your results for it. Change it?")) return;
    send({ type: "option", id, value });
  }

  const renewable = experiment.id === "machines-3" || part.id === "terminals";

  function another() {
    const lost = parts.some((p) => (p === part || (part.unit && p.unit === part.unit))
      && (state.parts[p.id].rows.length > 0 || Object.values(state.parts[p.id].answers).some((a) => a.text.trim() !== "")));
    if (!powered && lost && !window.confirm("Taking another clears the readings and your results for this one. Take another?")) return;
    send({ type: "renew", seed: Math.floor(Math.random() * 1e6) });
  }

  const bench = (
    <div className="mbench">
      <p className="m-model">{MODEL_NOTE}</p>
      {state.fault && <Fault fault={state.fault} />}
      <details className="m-nameplate">
        <summary>Nameplate (assumed typical values)</summary>
        <Nameplate lines={experiment.nameplate} />
      </details>
      {options.length > 0 && (
        <fieldset className="m-connections">
          <legend className="m-unseen">Connections</legend>
          {options.map((o) => (
            <label key={o.id}>
              {o.label}
              <select aria-label={o.label} value={now.options[o.id]} disabled={powered} onChange={(e) => choose(o.id, e.target.value)}>
                {o.choices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
              </select>
            </label>
          ))}
          {powered && <p className="m-hint">Locked: switch off to change.</p>}
        </fieldset>
      )}
      {/* The instruments come first, so that a narrow screen has them above the diagram. */}
      <div className="m-work">
        <div className="m-panel">
          <div className="m-meters" role="group" aria-label="Meters">
            {shownOf(part.meters, now.options).map((m) => (
              <div key={m.id} data-meter={m.id}>
                <span>{m.label}</span>
                <output>{(reading.meters[m.id] + 0).toFixed(m.digits)}{m.unit && ` ${m.unit}`}</output>
              </div>
            ))}
          </div>
          {reading.note && <p className="m-seen" role="status">{reading.note}</p>}
          {(shownOf(part.controls, now.options).length > 0 || toggles.length > 0) && (
            <div className="m-controls">
              {shownOf(part.controls, now.options).map((c) => (
                <Knob key={`${part.id}.${c.id}`} control={c} value={now.values[c.id]} onSet={(value) => send({ type: "value", id: c.id, value })} />
              ))}
              {toggles.length > 0 && (
                <div className="m-toggles">
                  {toggles.map((t) => (
                    <button key={t.id} aria-pressed={!!now.toggles[t.id]} onClick={() => send({ type: "toggle", id: t.id })}>
                      {now.toggles[t.id] ? t.closed : t.open}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
        <div className="m-picture">
          <Diagram experiment={experiment.id} {...drawn} />
          {Extra && <Extra experiment={experiment.id} {...drawn} reading={reading} rows={now.rows} />}
        </div>
      </div>
    </div>
  );

  const readings = (
    <>
      {now.rows.length === 0
        ? <p>No readings yet. Switch on, set the bench and press “Record reading”.</p>
        : (
          <>
            <Readings part={part} rows={now.rows} onDelete={(no) => send({ type: "delete", no })} />
            {graphs.map((g) => <Graph key={g.title} graph={g} rows={now.rows} options={now.options} />)}
          </>
        )}
      <SheetButton sheet={(signed) => <MachineReport experiment={experiment} state={state} views={{ Diagram }} {...signed} />} />
    </>
  );

  return (
    <Layout
      main="Bench"
      toolbar={
        <>
          {parts.length > 1 && (
            <select className="circuits" aria-label="Test" value={part.id} onChange={(e) => send({ type: "part", id: e.target.value })}>
              {parts.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          )}
          {renewable && <button onClick={another}>Take another</button>}
        </>
      }
      actions={
        <>
          <button className="power" aria-pressed={powered} onClick={() => send({ type: "power" })}>{powered ? "Switch off" : "Switch on"}</button>
          <button className="run" data-tour="run" disabled={!powered} onClick={() => { send({ type: "record" }); setTab("readings"); }}>Record reading</button>
        </>
      }
      circuit={bench}
      panel={
        <SidePanel
          chosen={tab}
          onChoose={setTab}
          tabs={[
            {
              id: "steps",
              label: "Steps",
              content: (
                <>
                  <h3>Before you start</h3>
                  <ul>{experiment.safety.map((rule) => <li key={rule}>{rule}</li>)}</ul>
                  <h3>{part.label}</h3>
                  <Steps key={part.id} steps={part.steps} />
                </>
              ),
            },
            { id: "readings", label: "Readings", content: readings },
            {
              id: "results",
              label: "Your results",
              content: results.length === 0 ? <p>Nothing to work out for this test.</p> : (
                <ul className="m-results">
                  {results.map((r) => <ResultItem key={`${part.id}.${r.id}`} result={r} state={now} send={send} />)}
                </ul>
              ),
            },
          ]}
        />
      }
    />
  );
}
