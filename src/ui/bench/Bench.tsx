import {
  addEdge, ConnectionMode, Controls, ReactFlow, ReactFlowProvider,
  useEdgesState, useNodesInitialized, useNodesState, useReactFlow, type Connection, type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { reading, toCircuit } from "../../core/bench";
import { MODELS, type Analysis, type Circuit, type Part, type PartType, type SimulationResult } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { simulate } from "../../core/simulate";
import { fieldValue, newPart, PARTS } from "../../core/parts";
import { FrequencyResponse, Oscilloscope } from "../plots/Plots";
import { Layout, SidePanel, type View } from "../experiment/Layout";
import { AnalysisSelect, AnalysisSettings } from "./AnalysisControls";
import { Explain } from "./Explain";
import { Steps } from "../experiment/Steps";
import { leads, startEdges, startNodes } from "./flow";
import "./bench.css";
import { PartIcon, PartNode, ResultContext, type PartNodeType } from "./PartNode";
import { ValueInput } from "./ValueInput";

const NODE_TYPES = { part: PartNode };
const FIT = { maxZoom: 1.1, padding: { x: "72px", top: "24px", bottom: "64px" } } as const;

const PALETTE: [string, PartType[]][] = [
  ["Passive", ["resistor", "capacitor", "inductor"]],
  ["Sources", ["vsource", "step", "sine", "square", "triangle", "ground"]],
  ["Semiconductors", ["diode", "zener", "bjt", "opamp"]],
  ["Meters", ["voltmeter", "ammeter"]],
];

export interface BenchProps {
  setup: Setup;
  /** The titles of the experiment's circuits, and which one this is. */
  circuits: string[];
  circuit: number;
  onCircuit: (index: number) => void;
  onRan: () => void;
  /** The expected readings, or what to show before the first run. */
  expected: ReactNode;
  /** Shown above the steps, where it cannot move the circuit. */
  note?: ReactNode;
  /** A further view beside the circuit, such as V-3's counter. */
  extra?: View;
}

function Workbench({ setup, circuits, circuit, onCircuit, onRan, expected, note, extra, onReset }: BenchProps & { onReset: () => void }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(startNodes(setup));
  const [edges, setEdges, onEdgesChange] = useEdgesState(startEdges(setup));
  const [result, setResult] = useState<SimulationResult>();
  const [analysis, setAnalysis] = useState<Analysis>(setup.circuit.analysis);
  const [error, setError] = useState<string>();
  const [running, setRunning] = useState(false);
  const [tab, setTab] = useState("steps");
  const [view, setView] = useState("circuit");
  const [prediction, setPrediction] = useState("");
  const { deleteElements, fitView } = useReactFlow<PartNodeType, Edge>();
  // Fit once, when every part has been measured; later edits keep the view.
  const measured = useNodesInitialized();
  const fitted = useRef(false);
  useEffect(() => {
    if (!measured || fitted.current) return;
    fitted.current = true;
    fitView(FIT);
  }, [measured, fitView]);
  // Bumped on every edit so that a late reply cannot label a changed circuit.
  const version = useRef(0);

  // The circuit of the result on screen; only that one can be explained.
  const [solved, setSolved] = useState<Circuit>();

  function changed() {
    version.current++;
    setResult(undefined);
    setError(undefined);
  }

  const selected = nodes.filter((n) => n.selected);
  const part = selected.length === 1 ? selected[0].data.part : undefined;
  const anySelected = selected.length > 0 || edges.some((e) => e.selected);

  async function run() {
    const sent = ++version.current;
    setRunning(true);
    setResult(undefined);
    setError(undefined);
    try {
      const request = toCircuit(nodes.map((n) => n.data.part), edges, analysis);
      const reply = await simulate(request);
      if (version.current === sent) {
        setSolved(request);
        setResult(reply);
        setTab("readings");
        setView(reply.type === "op" ? "circuit" : "plots");
        onRan();
      }
    } catch (e) {
      if (version.current === sent) setError(e instanceof Error ? e.message : String(e));
    } finally {
      setRunning(false);
    }
  }

  function add(type: PartType) {
    changed();
    setView("circuit");
    const added = newPart(type, nodes.map((n) => n.id));
    const offset = (nodes.length % 8) * 20;
    setNodes((all) => [
      ...all.map((n) => ({ ...n, selected: false })),
      { id: added.id, type: "part", position: { x: 60 + offset, y: 60 + offset },
        data: { part: added, rotate: 0 }, selected: true },
    ]);
  }

  function update(id: string, data: Partial<PartNodeType["data"]>) {
    setNodes((all) => all.map((n) => (n.id === id ? { ...n, data: { ...n.data, ...data } } : n)));
  }

  function edit(edited: Part) {
    changed();
    update(edited.id, { part: edited });
  }

  const parts = nodes.map((n) => n.data.part);
  const measured_ = result ? parts.flatMap((p) => {
    const shown = reading(p, result);
    return shown ? [[p.id, shown]] : [];
  }) : [];

  const palette = (
    <>
      <h2>Parts</h2>
      {PALETTE.map(([group, types]) => (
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
    </>
  );

  const toolbar = (
    <>
      <select className="circuits" aria-label="Circuit" value={circuit} onChange={(e) => onCircuit(Number(e.target.value))}>
        {circuits.map((title, i) => <option key={title} value={i}>{title}</option>)}
      </select>
      <AnalysisSelect analysis={analysis} parts={parts} onChange={(next) => { changed(); setAnalysis(next); }} />
    </>
  );

  const actions = (
    <>
      <button onClick={onReset}>Reset</button>
      <button className="run" data-tour="run" onClick={run} disabled={running}>
        <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><path d="M0 0l14 8-14 8z" fill="currentColor" /></svg>
        {running ? "Running…" : "Run circuit"}
      </button>
    </>
  );

  // The selected part's settings float on the pad, so that nothing moves.
  const editor = (
    <div className="editor" role="group" aria-label="Selected part">
      {anySelected ? (
        <>
          <strong>{part ? `${part.id} selected` : "Selected"}</strong>
          {part && PARTS[part.type].fields.map((field) => (
            <ValueInput
              key={`${part.id}.${field.key}`}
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
          {part?.type === "opamp" && <small>Connect both supply pins, for example to +12 V and −12 V.</small>}
        </>
      ) : (
        <span>Select a part to change it. Drag from one terminal to another to wire.</span>
      )}
    </div>
  );

  const meters = parts.filter((p) => p.type === "voltmeter" || p.type === "ammeter");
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
      {result && result.type !== "op" && <p><small>The plots are over the circuit: use the Circuit and Plots switch.</small></p>}
      {others.length > 0 && <ul>{others.map(([id, shown]) => <li key={id}><strong>{id}</strong>: {shown}</li>)}</ul>}
      {expected}
    </>
  );

  const plots = result && result.type !== "op" && (
    <>
      {result.type === "tran" && <Oscilloscope result={result} parts={parts} plot={setup.plot} />}
      {result.type === "ac" && analysis.type === "ac" && (
        <FrequencyResponse result={result} parts={parts} plot={setup.plot} source={analysis.source} />
      )}
    </>
  );
  const views = [...(plots ? [{ id: "plots", label: "Plots", content: plots }] : []), ...(extra ? [extra] : [])];
  const red = leads(parts, edges);

  return (
    <Layout
      palette={palette}
      toolbar={toolbar}
      actions={actions}
      views={views}
      view={view}
      onView={setView}
      circuit={
        <div className="canvas">
          {error && <p className="error overlay" role="alert">{error}</p>}
          <ResultContext.Provider value={result}>
            <ReactFlow
              nodes={nodes}
              edges={edges.map((e) => (red.has(e) ? { ...e, className: "lead" } : e))}
              nodeTypes={NODE_TYPES}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onDelete={changed}
              onConnect={(c: Connection) => {
                changed();
                setEdges((all) => addEdge(c, all));
              }}
              isValidConnection={(c) => c.source !== c.target || c.sourceHandle !== c.targetHandle}
              connectionMode={ConnectionMode.Loose}
              defaultEdgeOptions={{ type: "smoothstep" }}
              deleteKeyCode={["Backspace", "Delete"]}
              snapToGrid
              snapGrid={[10, 10]}
              // The mouse wheel scrolls; zoom with the buttons or by pinching.
              zoomOnScroll={false}
              preventScrolling={false}
            >
              <Controls showInteractive={false} position="top-right" />
            </ReactFlow>
          </ResultContext.Provider>
          {editor}
        </div>
      }
      panel={
        <SidePanel
          chosen={tab}
          onChoose={setTab}
          settings={
            <div className="settings">
              <AnalysisSettings key={analysis.type} analysis={analysis} parts={parts}
                                onChange={(next) => { changed(); setAnalysis(next); }} />
              <small>Device models are generic and nothing was measured on hardware.</small>
            </div>
          }
          tabs={[
            { id: "steps", label: "Steps", content: <>{note}<Steps steps={setup.steps} /></> },
            { id: "readings", label: "Readings", content: <div data-tour="predict">{readings}</div> },
            {
              id: "explain",
              label: "Explain",
              content: result && solved
                ? <Explain key={version.current} circuit={solved} />
                : <p>Run the simulation first, then ask for an explanation.</p>,
            },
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
      <Workbench {...props} onReset={() => setResets((n) => n + 1)} />
    </ReactFlowProvider>
  );
}
