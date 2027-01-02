import {
  addEdge, ConnectionMode, Controls, ReactFlow, ReactFlowProvider,
  useEdgesState, useNodesInitialized, useNodesState, useReactFlow, type Connection, type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { reading, toCircuit } from "../../core/bench";
import type { Drawing } from "../../core/board";
import { checkCircuit, type Report } from "../../core/check";
import { errorOf } from "../../core/errors";
import { codesOf, findFaults } from "../../core/faults";
import { MODELS, type Analysis, type Circuit, type Part, type PartType, type SimulationResult } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { ApiError, simulate } from "../../core/simulate";
import type { LiveBoard } from "../../core/live";
import { begin, record, redo, seal, typingIn, undo, type History } from "../../core/history";
import { fieldValue, newPart, PARTS } from "../../core/parts";
import { FrequencyResponse, Oscilloscope } from "../plots/Plots";
import { Layout, SidePanel, type Tab, type View } from "../experiment/Layout";
import { AnalysisSelect, AnalysisSettings } from "./AnalysisControls";
import { Explain } from "./Explain";
import { HelpLink } from "../help/Help";
import { AttemptContext, ExplainContext } from "../session";
import { Steps } from "../experiment/Steps";
import { minZoom } from "../phone";
import { PrintButton, type Paper } from "../print/PrintReport";
import { boardOf, drawingOf, leads, patchBoard, startEdges, startNodes } from "./flow";
import "./bench.css";
import { HoldersContext, PartIcon, PartNode, ResultContext, type Holder, sizeOf, type PartNodeType } from "./PartNode";
import { Tray } from "./Tray";
import { ValueInput } from "./ValueInput";

const NODE_TYPES = { part: PartNode };
const FIT = { maxZoom: 1.1, padding: { x: "72px", top: "24px", bottom: "64px" } } as const;

const PALETTE: [string, PartType[]][] = [
  ["Passive", ["resistor", "capacitor", "inductor"]],
  ["Sources", ["vsource", "step", "sine", "square", "triangle", "ground"]],
  ["Semiconductors", ["diode", "zener", "bjt", "opamp", "timer555", "nand", "oneshot"]],
  ["Meters", ["voltmeter", "ammeter"]],
];

/** Whether the open lab offers this part, in this model. */
export const inOpenLab = (part: Part) =>
  PALETTE.some(([, types]) => types.includes(part.type)) && (!("model" in part) || (MODELS[part.type] as readonly string[]).includes(part.model));

/** Build: an empty board and this circuit's parts. Show: the circuit wired, and every part. */
export type Mode = "build" | "show";

/** What the student has put on a board, to come back to. */
export interface Board {
  nodes: PartNodeType[];
  edges: Edge[];
  analysis: Analysis;
}

/** The open lab: every part on a board of the student's own, with undo and redo. */
export interface OpenBench {
  /** Only to look at and run, as a public project is: no parts to add, and no undo or check. Give `locked` as well. */
  look?: boolean;
  /** The panel tab it opens at, when not Readings. */
  first?: string;
  /** Panel tabs of its own, after Readings. */
  tabs?: Tab[];
  /** The board can be looked at and run, but not changed. */
  locked?: boolean;
  /** The board is shared: it is told what is done here, tells what others do, and keeps the steps of undo. */
  live?: LiveBoard;
  /** The parts that others have selected. */
  holders?: Map<string, Holder[]>;
  /** The panel tab on screen. */
  onTab?: (id: string) => void;
}

const NOTHING = () => () => {};

export interface BenchProps {
  setup: Setup;
  mode: Mode;
  /** Without it there is no switch between the two. */
  onMode?: (mode: Mode) => void;
  board?: Board;
  onBoard?: (board: Board | undefined) => void;
  /** Whether this board has been checked and found right, and what to do when it is. */
  passed?: boolean;
  onPassed?: () => void;
  /** The titles of the experiment's circuits, and which one this is. */
  circuits?: string[];
  circuit?: number;
  onCircuit?: (index: number) => void;
  /** The circuit has been run: a built one counts once it has passed the check. */
  onRan?: () => void;
  /** The expected readings, or what to show before the first run. */
  expected?: ReactNode;
  /** Shown above the steps, where it cannot move the circuit. */
  note?: ReactNode;
  /** Offers the circuit to be changed freely, elsewhere: the board as it stands, or the experiment's own while it is being built. */
  onChangeIt?: (drawing: Drawing) => void;
  /** What to build by, in place of the steps. */
  guide?: Tab;
  /** A further view beside the circuit, such as the converter's counter. */
  extra?: View;
  open?: OpenBench;
  /** Offers the report to print, with what this page adds to it. */
  paper?: Paper;
  /** What the attempt log calls this: the experiment, "open" or the project. */
  place?: string;
}

/** Where the drawing's parts lie, with room round them. An empty board shows this much. */
function areaOf(setup: Setup) {
  const places = setup.circuit.parts.map((p) => ({ ...setup.layout[p.id], size: sizeOf(p.type) }));
  const [left, top] = [Math.min(...places.map((p) => p.x)), Math.min(...places.map((p) => p.y))];
  const width = Math.max(...places.map((p) => p.x + p.size)) - left;
  const height = Math.max(...places.map((p) => p.y + p.size)) - top;
  const [w, h] = [Math.max(width, 420), Math.max(height, 280)];
  // Room above for wires, at the right for labels and readings, and below for the selected part's settings.
  return { x: left - (w - width) / 2 - 30, y: top - (h - height) / 2 - 40, width: w + 140, height: h + 130 };
}

function Workbench({
  setup, mode, onMode, board, onBoard, passed, onPassed, circuits, circuit = 0, onCircuit, onRan, expected, note, guide, extra, open, place, paper, onChangeIt, onReset,
}: BenchProps & { onReset: () => void }) {
  const building = mode === "build";
  const locked = !!open?.locked;
  const [nodes, setNodes, onNodesChange] = useNodesState<PartNodeType>(board?.nodes ?? (building ? [] : startNodes(setup)));
  const [edges, setEdges, onEdgesChange] = useEdgesState(board?.edges ?? (building ? [] : startEdges(setup)));
  const [result, setResult] = useState<SimulationResult>();
  const [analysis, setAnalysis] = useState<Analysis>(board?.analysis ?? setup.circuit.analysis);
  const [report, setReport] = useState<Report>();
  /** The board has changed since the report was made. */
  const [stale, setStale] = useState(false);
  useEffect(() => onBoard?.({ nodes, edges, analysis }), [nodes, edges, analysis, onBoard]);
  /** The readings on screen are of the board as it was. Only on a live board: elsewhere a change takes them away. */
  const [old, setOld] = useState(false);
  const [error, setError] = useState<{ message: string; code?: string }>();
  const [running, setRunning] = useState(false);
  const explaining = useContext(ExplainContext);
  const log = useContext(AttemptContext);
  const [tab, setTab] = useState(open ? open.first ?? "readings" : guide?.id ?? "steps");
  const onTab = open?.onTab;
  useEffect(() => onTab?.(tab), [tab, onTab]);
  const [view, setView] = useState("circuit");
  /** On a phone, the box of the selected part's settings may be folded out of the way. */
  const [folded, setFolded] = useState(false);
  const [prediction, setPrediction] = useState("");
  const { deleteElements, fitView, fitBounds, screenToFlowPosition } = useReactFlow<PartNodeType, Edge>();
  const pad = useRef<HTMLDivElement>(null);
  // Fit once, when every part has been measured; later edits keep the view.
  const measured = useNodesInitialized();
  // A board that opens empty is never fitted: it would jump to the first part.
  const fitted = useRef(!!open && !board?.nodes.length);
  useEffect(() => {
    if (building || !measured || fitted.current) return;
    fitted.current = true;
    fitView(FIT);
  }, [building, measured, fitView]);
  // Bumped on every edit so that a late reply cannot label a changed circuit.
  const version = useRef(0);

  // The circuit of the result on screen; only that one can be explained.
  const [solved, setSolved] = useState<Circuit>();

  /** The channels that the plots show, for the printed report. */
  const onScreen = useRef<Setup["plot"]>(undefined);
  const shows = useCallback((plot: Setup["plot"]) => { onScreen.current = plot; }, []);

  const live = open?.live;
  const now = () => live?.state;
  const liveState = useSyncExternalStore(live?.subscribe ?? NOTHING, now, now);
  /** How many of the changes made elsewhere are on this board. */
  const [absorbed, setAbsorbed] = useState(() => live?.taken ?? 0);
  const lastPatch = useRef(absorbed);
  useEffect(() => live?.patchesTo((patch, count) => {
    if (count <= lastPatch.current) return;
    lastPatch.current = count;
    const to = patchBoard(patch);
    setNodes(to.nodes);
    setEdges(to.edges);
    setAnalysis(to.analysis);
    setAbsorbed(count);
    // Where a part sits changes no reading.
    if (Object.keys(patch.renamed).length || patch.ops.some((op) => op.op !== "move")) changed();
  }), [live]);

  const undoable = !!open;
  const [history, setHistory] = useState<History<Drawing>>();
  /** Bumped by undo and redo, so that the value boxes show what came back. */
  const [travels, setTravels] = useState(0);
  // Nothing is recorded while a part is being dragged: one drag is one step.
  const snapshot = useMemo(
    () => (undoable && !nodes.some((n) => n.dragging) ? drawingOf({ nodes, edges, analysis }) : undefined),
    [undoable, nodes, edges, analysis]);
  useEffect(() => {
    if (live) {
      if (snapshot) live.shows(snapshot, absorbed);
    } else if (snapshot) setHistory((h) => (h ? record(h, snapshot, typingIn(h.present, snapshot)) : begin(snapshot)));
  }, [snapshot, absorbed, live]);
  /** Leaving a field ends the step that typing in it makes. */
  const leftField = () => (live ? live.seal() : setHistory((h) => h && seal(h)));

  function changed() {
    version.current++;
    // Others may change a live board at any moment: readings stay to be read, marked old.
    if (live) setOld(true);
    else setResult(undefined);
    setError(undefined);
    setStale(true);
  }

  // Where the panel lies under the board, bring what the check found into view.
  useEffect(() => {
    if (report && window.matchMedia?.("(max-width: 1099px)").matches)
      document.getElementById("tab-check")?.scrollIntoView?.({ block: "center" });
  }, [report]);

  function travel(step: typeof undo<Drawing>) {
    if (live) {
      if (step === undo) live.undo();
      else live.redo();
      setTravels((t) => t + 1);
      return;
    }
    if (!history) return;
    const next = step(history);
    if (next === history) return;
    changed();
    const back = boardOf(next.present);
    const known = new Map(nodes.map((n) => [n.id, n]));
    setNodes(back.nodes.map((n) => ({ ...known.get(n.id), ...n })));
    setEdges(back.edges);
    setAnalysis(back.analysis);
    setHistory(next);
    setTravels((t) => t + 1);
  }
  const travelling = useRef(travel);
  travelling.current = travel;
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (!undoable) return;
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.key.toLowerCase() !== "z") return;
      if (openRef.current?.locked) return;
      // A text box has an undo of its own.
      if ((e.target as Element).closest?.('textarea, input:not([type="checkbox"])')) return;
      e.preventDefault();
      travelling.current(e.shiftKey ? redo : undo);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [undoable]);

  const selected = nodes.filter((n) => n.selected);
  const part = selected.length === 1 ? selected[0].data.part : undefined;
  const selectedIds = selected.map((n) => n.id).join();
  useEffect(() => live?.select(selectedIds ? selectedIds.split(",") : []), [live, selectedIds]);
  const anySelected = selected.length > 0 || edges.some((e) => e.selected);

  async function run() {
    const sent = ++version.current;
    // On a live board an answer still counts when someone has changed something meanwhile: it is old, not wrong.
    const wanted = () => !!live || version.current === sent;
    setRunning(true);
    setResult(undefined);
    setError(undefined);
    try {
      const request = toCircuit(nodes.map((n) => n.data.part), edges, analysis);
      const reply = await simulate(request);
      if (wanted()) {
        setOld(version.current !== sent);
        setSolved(request);
        setResult(reply);
        setTab("readings");
        setView(reply.type === "op" ? "circuit" : "plots");
        if (!building || passed) onRan?.();
      }
      if (place) log?.(place, "run", []);
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      if (place && code) log?.(place, "run", [code]);
      if (wanted()) {
        setError({ message: e instanceof Error ? e.message : String(e), code });
        // On a board of one's own, a run that fails brings up what looks wrong. Run stays as it is.
        if (open) {
          const found = faults();
          if (found.problems.length) {
            setReport(found);
            setStale(false);
            setTab("check");
          }
        }
      }
    } finally {
      setRunning(false);
    }
  }

  function add(type: PartType) {
    changed();
    setView("circuit");
    const added = newPart(type, nodes.map((n) => n.id));
    const offset = (nodes.length % 8) * 20;
    const { x, y, hidden } = open ? freeSpot(sizeOf(type)) : { x: 60 + offset, y: 60 + offset, hidden: false };
    setNodes((all) => [
      ...all.map((n) => ({ ...n, selected: false })),
      { id: added.id, type: "part", position: { x, y }, data: { part: added, rotate: 0 }, selected: true },
    ]);
    // Once the new part has been measured.
    if (hidden) setTimeout(() => void fitView({ padding: "40px", maxZoom: 1 }), 50);
  }

  /** Whether a part of this size would lie clear of those on the board. */
  const free = (x: number, y: number, size: number) => nodes.every(({ position: at, data }) => {
    const other = sizeOf(data.part.type);
    return at.x >= x + size || x >= at.x + other || at.y >= y + size || y >= at.y + other;
  });

  /** A clear place in what is now on screen, row by row, as many to a row as fit there. */
  function freeSpot(size: number) {
    const area = pad.current?.getBoundingClientRect();
    const corner = screenToFlowPosition({ x: area?.left ?? 0, y: area?.top ?? 0 });
    const across = screenToFlowPosition({ x: area?.right ?? 0, y: area?.bottom ?? 0 });
    const [left, top] = [Math.round(corner.x / 10) * 10 + 20, Math.round(corner.y / 10) * 10 + 30];
    // The zoom buttons are at the right.
    const columns = Math.max(1, Math.min(6, Math.floor((across.x - left - 40) / 110)));
    for (let i = 0; i < 100; i++) {
      const [x, y] = [left + (i % columns) * 110, top + Math.floor(i / columns) * 100];
      // Below what is on screen, the board is zoomed out to keep the part in view.
      if (free(x, y, size)) return { x, y, hidden: y + size > across.y };
    }
    return { x: left, y: top, hidden: false };
  }

  /** Puts a part from the tray on the board, turned as the drawing has it. */
  function put(part: Part, x: number, y: number) {
    changed();
    setView("circuit");
    const size = sizeOf(part.type);
    for (let tries = 0; tries < 20 && !free(x, y, size); tries++) y += 20;
    setNodes((all) => [
      ...all.map((n) => ({ ...n, selected: false })),
      { id: part.id, type: "part", position: { x, y }, data: { part, rotate: setup.layout[part.id]?.rotate ?? 0 }, selected: true },
    ]);
  }

  function drop(part: Part, clientX: number, clientY: number) {
    const area = pad.current?.getBoundingClientRect();
    if (!area || clientX < area.left || clientX > area.right || clientY < area.top || clientY > area.bottom) return;
    const { x, y } = screenToFlowPosition({ x: clientX, y: clientY });
    const snap = (v: number) => Math.round((v - sizeOf(part.type) / 2) / 10) * 10;
    put(part, snap(x), snap(y));
  }

  /** The open lab's report: common faults, with no circuit to compare with. */
  function faults(): Report {
    const problems = findFaults(nodes.map((n) => n.data.part), edges, analysis);
    return { ok: !problems.length, problems, more: 0, swapped: [], codes: codesOf(problems) };
  }

  function check() {
    const found = open ? faults()
      : checkCircuit(setup.circuit, nodes.map((n) => ({ part: n.data.part, rotate: n.data.rotate })), edges);
    setReport(found);
    setStale(false);
    setView("circuit");
    setTab("check");
    if (place) log?.(place, "check", found.codes ?? []);
    if (open || !found.ok) return;
    onPassed?.();
    // The readings on screen are this circuit's.
    if (result) onRan?.();
  }

  function update(id: string, data: Partial<PartNodeType["data"]>) {
    setNodes((all) => all.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)));
  }

  function edit(edited: Part) {
    changed();
    update(edited.id, { part: edited });
  }

  const parts = nodes.map((n) => n.data.part);
  // Old readings are of the circuit that was simulated, whatever has been added or removed since.
  const read = result && old && solved ? solved : { parts, analysis };
  const measured_ = result ? read.parts.flatMap((p) => {
    const shown = reading(p, result);
    return shown ? [[p.id, shown]] : [];
  }) : [];

  const waiting = useMemo(() => {
    const placed = new Set(nodes.map((n) => n.id));
    return building ? setup.circuit.parts.filter((p) => !placed.has(p.id)) : [];
  }, [building, nodes, setup]);

  const palette = !open?.look && (
    <fieldset className="lockable" disabled={locked}>
      {onMode && (
        <div className="switch small mode" role="group" aria-label="How to start">
          <button aria-pressed={building} onClick={() => onMode("build")}>Build it yourself</button>
          <button aria-pressed={!building} onClick={() => onMode("show")}>Show circuit</button>
        </div>
      )}
      {onChangeIt && (
        <button className="change-it" title="A copy of this circuit, to change as you like. This experiment stays as it is."
                onClick={() => onChangeIt(drawingOf(building ? { nodes: startNodes(setup), edges: startEdges(setup), analysis: setup.circuit.analysis } : { nodes, edges, analysis }))}>
          Change it in the open lab
        </button>
      )}
      {building && (
        <Tray parts={waiting} onDrop={drop}
              onPlace={(part) => put(part, setup.layout[part.id]?.x ?? 0, setup.layout[part.id]?.y ?? 0)} />
      )}
      {!building && <h2>Parts</h2>}
      {!building && PALETTE.map(([group, types]) => (
        <section key={group}>
          <h3>{group}</h3>
          <div>
            {types.map((type) => (
              <button key={type} onClick={() => add(type)} title={`Add: ${PARTS[type].name}`}>
                <PartIcon type={type} />
                {PARTS[type].name}
              </button>
            ))}
          </div>
        </section>
      ))}
    </fieldset>
  );

  const toolbar = circuits && (
    <select className="circuits" aria-label="Circuit" title={circuits[circuit]} value={circuit} onChange={(e) => onCircuit?.(Number(e.target.value))}>
      {circuits.map((title, i) => <option key={title} value={i}>{title}</option>)}
    </select>
  );
  const forAnalysis = {
    analysis,
    parts: building ? setup.circuit.parts : parts,
    onChange: (next: Analysis) => { changed(); setAnalysis(next); },
  };

  const actions = (
    <>
      {open && !open.look && (
        <>
          <button onClick={() => travel(undo)} disabled={locked || !(live ? liveState?.canUndo : history?.past.length)} title="Undo (Ctrl+Z)">Undo</button>
          <button onClick={() => travel(redo)} disabled={locked || !(live ? liveState?.canRedo : history?.future.length)} title="Redo (Ctrl+Shift+Z)">Redo</button>
          {/* Undo brings it all back, so it asks nothing first. */}
          <button disabled={locked || !nodes.length} onClick={() => { changed(); setNodes([]); setEdges([]); }}>Clear</button>
        </>
      )}
      {!open && (building ? (
        <button disabled={!nodes.length}
                onClick={() => { if (window.confirm("Take every part and wire off the board?")) onReset(); }}>Clear</button>
      ) : <button onClick={onReset}>Reset</button>)}
      {building && <button className="outline" data-tour="check" onClick={check}>Check my circuit</button>}
      {open && !open.look && <button className="outline" onClick={check}>Check circuit</button>}
      <button className="run" data-tour="run" onClick={run} disabled={running}>
        <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M0 0l14 8-14 8z" fill="currentColor" /></svg>
        {running ? "Running…" : "Run circuit"}
      </button>
    </>
  );

  // The selected part's settings float on the pad, so that nothing moves.
  const editor = (
    <div className={folded ? "editor folded" : "editor"} role="group" aria-label="Selected part" onBlur={leftField}>
      {anySelected ? (
        <fieldset className="lockable" disabled={locked}>
          <strong>{part ? `${part.id} selected` : "Selected"}</strong>
          {part && PARTS[part.type].fields.map((field) => (
            <ValueInput
              key={`${part.id}.${field.key}.${travels}`}
              label={`${part.id} ${field.label} (${field.unit})`}
              value={fieldValue(part, field.key)}
              onChange={(value) => edit({ ...part, [field.key]: value } as Part)}
            />
          ))}
          {part && "model" in part && (
            <label>
              {part.id} model{" "}
              <select value={part.model} onChange={(e) => edit({ ...part, model: e.target.value })}>
                {MODELS[part.type].map((model) => <option key={model}>{model}</option>)}
              </select>
            </label>
          )}
          {part?.type === "sine" && (
            <label className="tick">
              <input type="checkbox" checked={part.rectify ?? false}
                     onChange={(e) => edit({ ...part, rectify: e.target.checked })} />{" "}
              full-wave rectified
            </label>
          )}
          {part && (
            <button onClick={() => update(part.id, { rotate: ((selected[0].data.rotate + 90) % 360) as 0 | 90 | 180 | 270 })}>
              Rotate
            </button>
          )}
          <button onClick={() => deleteElements({ nodes: selected, edges: edges.filter((e) => e.selected) })}>Delete</button>
          {part?.type === "bjt" && (
            <small>Where a manual offers BC108, BC109, BC147 or BC148 as an alternative, use BC107.</small>
          )}
          {part?.type === "timer555" && (
            <small>A simplified 555 with no delays of its own. Pin 5 may stay open. Wire reset (4) to the supply when it is not used.</small>
          )}
          {part?.type === "oneshot" && <small>A simplified 74121. Pins 1, 6 and 9 may stay open. For a resistor of your own, wire it from pin 11 to the supply.</small>}
          {part?.type === "nand" && <small>A simplified 7400 gate with its 5 V supply inside. It draws no input current.</small>}
          {part?.type === "opamp" && <small>Connect both supply pins, for example to +12 V and −12 V.</small>}
        </fieldset>
      ) : (
        <span>
          {building && !nodes.length ? "Click a part in the list, or drag it here."
            : locked ? "Select a part to see its settings."
            : open && !nodes.length ? "Click a part in the list to put it on the board."
            : "Select a part to change it. Drag from one terminal to another to wire."}
        </span>
      )}
      <button type="button" className="fold" aria-expanded={!folded} onClick={() => setFolded(!folded)}>
        {folded ? (part ? `${part.id} settings` : "Settings") : "Hide"}
      </button>
    </div>
  );

  const meters = read.parts.filter((p) => p.type === "voltmeter" || p.type === "ammeter");
  const others = measured_.filter(([id]) => !meters.some((m) => m.id === id));
  const readings = (
    <>
      <label className="prediction">
        Your prediction{meters[0] ? ` for ${meters[0].id}` : ""}
        <input type="text" value={prediction} placeholder="Write it down before you run"
               onChange={(e) => setPrediction(e.target.value)} />
      </label>
      <dl className="meters">
        {meters.map((m) => (
          <div key={m.id}>
            <dt>{m.id} simulated</dt>
            <dd>{(result && reading(m, result)) ?? (result ? "see the plots" : "not run yet")}</dd>
          </div>
        ))}
      </dl>
      {!result && <p><small>Press Run circuit to take readings.</small></p>}
      {result && old && <p className="old" role="status">Old readings: the board has changed since. Run the circuit again.</p>}
      {result && result.type !== "op" && <p><small>The plots are over the circuit: use the Circuit and Plots switch.</small></p>}
      {others.length > 0 && <ul>{others.map(([id, shown]) => <li key={id}><strong>{id}</strong>: {shown}</li>)}</ul>}
      {expected}
      {paper && (
        <>
          {paper.notes && (
            <label className="notes">
              Notes for your report
              <textarea rows={4} maxLength={5000} value={paper.notes.text} onChange={(e) => paper.notes!.onChange(e.target.value)} />
              <small>They are printed with it, and not saved anywhere.</small>
            </label>
          )}
          {nodes.length > 0 && (
            <PrintButton paper={paper} disabled={running} take={() => ({
              nodes, edges, circuit: toCircuit(parts, edges, analysis), solved, result, old, failure: error?.message, plot: onScreen.current ?? setup.plot,
            })} />
          )}
        </>
      )}
    </>
  );

  const verdict = !report ? ""
    : !open ? (report.ok ? "Correct: every connection is right." : "Not right yet.")
      : !nodes.length ? "The board is empty."
        : report.ok ? "No common faults found. The simulator still has the last word." : "Worth a look:";
  const checked = report && (
    <div className="report">
      <p role="status">
        <strong>{verdict}</strong>
        {stale && " You have changed the board since. Check it again."}
      </p>
      {!report.ok && (
        <ol>
          {report.problems.map((p) => (
            <li key={p.text}>
              {p.why ? <strong>{p.text}</strong> : <>{p.text} <HelpLink code={p.code} /></>}
              {p.why && (
                <>
                  <p><em>Why it matters:</em> {p.why}</p>
                  <p><em>How to fix it:</em> {p.fix} <HelpLink code={p.code} /></p>
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {report.more > 0 && <p>There {report.more === 1 ? "is 1 more thing" : `are ${report.more} more things`} to put right after {report.problems.length === 1 ? "this" : "these"}.</p>}
      {report.ok && !open && !result && <p>Now write down your prediction and press Run circuit.</p>}
      {report.swapped.length > 0 && (
        <p>
          Some identical parts stand in each other’s place, which makes no difference:{" "}
          {report.swapped.map(([own, drawn]) => `your ${own} is the drawing’s ${drawn}`).join(", ")}. Read the names in the
          {guide ? "documentation" : "steps and the expected readings"} that way.
        </p>
      )}
    </div>
  );

  const plots = result && result.type !== "op" && (
    <>
      {old && <p className="old">Old: the board has changed since this was simulated.</p>}
      {result.type === "tran" && <Oscilloscope result={result} parts={read.parts} plot={setup.plot} onShown={shows} />}
      {result.type === "ac" && read.analysis.type === "ac" && (
        <FrequencyResponse result={result} parts={read.parts} plot={setup.plot} source={read.analysis.source} onShown={shows} />
      )}
    </>
  );
  const views = [...(plots ? [{ id: "plots", label: "Plots", content: plots }] : []), ...(extra ? [extra] : [])];
  const red = leads(parts, edges);
  // What the last check found, until the board changes.
  const pointed = report && !stale ? report.problems : [];
  const wrongParts = new Set(pointed.flatMap((p) => p.parts));
  const wrongWires = new Set(pointed.flatMap((p) => (p.link ? [p.link] : [])));
  const shownNodes = wrongParts.size ? nodes.map((n) => (wrongParts.has(n.id) ? { ...n, className: "wrong" } : n)) : nodes;

  return (
    <Layout
      palette={palette}
      toolbar={toolbar}
      actions={actions}
      views={views}
      view={view}
      onView={setView}
      circuit={
        <div className="canvas" ref={pad}>
          {error && (
            <p className="error overlay" role="alert">
              {errorOf(error.code) && <>{errorOf(error.code)!.title}. </>}
              {error.message} <HelpLink code={error.code} />
            </p>
          )}
          <HoldersContext.Provider value={open?.holders}>
          <ResultContext.Provider value={old ? undefined : result}>
            <ReactFlow
              nodes={shownNodes}
              edges={edges.map((e) => (wrongWires.has(e) ? { ...e, className: "wrong" } : red.has(e) ? { ...e, className: "lead" } : e))}
              nodeTypes={NODE_TYPES}
              // A board being built has room for the whole circuit from the start.
              onInit={() => { if (building) fitBounds(areaOf(setup), { padding: 0.02 }); }}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onDelete={changed}
              nodesDraggable={!locked}
              nodesConnectable={!locked}
              onConnect={(c: Connection) => {
                changed();
                setEdges((all) => addEdge(c, all));
              }}
              isValidConnection={(c) => c.source !== c.target || c.sourceHandle !== c.targetHandle}
              connectionMode={ConnectionMode.Loose}
              defaultEdgeOptions={{ type: "smoothstep" }}
              deleteKeyCode={locked ? null : ["Backspace", "Delete"]}
              snapToGrid
              snapGrid={[10, 10]}
              // The mouse wheel scrolls; zoom with the buttons or by pinching.
              zoomOnScroll={false}
              preventScrolling={false}
              minZoom={open?.look || guide ? 0.1 : minZoom()}
            >
              <Controls showInteractive={false} position="top-right" />
            </ReactFlow>
          </ResultContext.Provider>
          </HoldersContext.Provider>
          {editor}
        </div>
      }
      panel={
        <SidePanel
          chosen={tab}
          onChoose={setTab}
          settings={
            <div className="settings" onBlur={leftField}>
              <fieldset className="lockable" disabled={locked}>
                <AnalysisSelect {...forAnalysis} />
                <AnalysisSettings key={`${analysis.type}.${travels}`} {...forAnalysis} />
              </fieldset>
              <small>Device models are generic and nothing was measured on hardware.</small>
            </div>
          }
          tabs={[
            ...(open ? [] : guide ? [guide] : [{ id: "steps", label: "Steps", content: <>{note}<Steps steps={setup.steps} /></> }]),
            // Where nothing can be changed it only says why a run failed.
            ...(building || (open && (!open.look || report)) ? [{
              id: "check",
              label: "Check",
              content: checked ?? <p>{open
                ? "Press Check circuit for common faults, such as a missing ground. They are hints: you can run whatever they say."
                : `Build the circuit from the ${guide ? "documentation" : "manual"}, then press Check my circuit. It looks at what is joined to what, not at where the parts sit.`}</p>,
            }] : []),
            { id: "readings", label: "Readings", content: readings },
            ...(open?.tabs ?? []),
            ...(explaining ? [{
              id: "explain",
              label: "Explain",
              content: result && solved
                ? <Explain key={version.current} circuit={solved} />
                : <p>Run the simulation first, then ask for an explanation.</p>,
            }] : []),
          ]}
        />
      }
    />
  );
}

export function Bench(props: BenchProps) {
  // Reset remounts the bench, so it opens exactly as it did the first time.
  const [resets, setResets] = useState(0);
  return (
    <ReactFlowProvider key={resets}>
      <Workbench {...props} board={resets ? undefined : props.board} onReset={() => setResets((n) => n + 1)} />
    </ReactFlowProvider>
  );
}
