import {
  addEdge, Background, ConnectionMode, Controls, ReactFlow, ReactFlowProvider,
  useEdgesState, useNodesInitialized, useNodesState, useReactFlow, type Connection, type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { reading, toCircuit } from "../../core/bench";
import { MODELS, terminalKey, type Analysis, type Circuit, type Part, type PartType, type SimulationResult } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { simulate } from "../../core/simulate";
import { fieldValue, newPart, PARTS } from "../../core/parts";
import { FrequencyResponse, Oscilloscope } from "../plots/Plots";
import { Layout, SidePanel } from "../experiment/Layout";
import { AnalysisSelect, AnalysisSettings } from "./AnalysisControls";
import { Explain } from "./Explain";
import "./bench.css";
import { PartNode, ResultContext, type PartNodeType } from "./PartNode";
import { ValueInput } from "./ValueInput";

const NODE_TYPES = { part: PartNode };
const FIT = { maxZoom: 1.1, padding: "48px" as const };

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
}

const startNodes = ({ circuit, layout }: Setup): PartNodeType[] =>
  circuit.parts.map((part, i) => {
    const { x, y, rotate = 0 } = layout[part.id] ?? { x: i * 110, y: 0 };
    return { id: part.id, type: "part", position: { x, y }, data: { part, rotate } };
  });

const startEdges = ({ circuit }: Setup): Edge[] =>
  circuit.wires.map(({ from, to }) => ({
    id: `${terminalKey(from)}--${terminalKey(to)}`,
    source: from.part,
    sourceHandle: from.terminal,
    target: to.part,
    targetHandle: to.terminal,
  }));

function Workbench({ setup, circuits, circuit, onCircuit, onRan, expected, onReset }: BenchProps & { onReset: () => void }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(startNodes(setup));
  const [edges, setEdges, onEdgesChange] = useEdgesState(startEdges(setup));
  const [result, setResult] = useState<SimulationResult>();
  const [analysis, setAnalysis] = useState<Analysis>(setup.circuit.analysis);
  const [error, setError] = useState<string>();
  const [running, setRunning] = useState(false);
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

  const palette = PALETTE.map(([group, types]) => (
    <section key={group}>
      <h3>{group}</h3>
      <div>
        {types.map((type) => (
          <button key={type} onClick={() => add(type)}>+ {PARTS[type].name}</button>
        ))}
      </div>
    </section>
  ));

  const toolbar = (
    <>
      <label>
        Circuit{" "}
        <select className="circuits" value={circuit} onChange={(e) => onCircuit(Number(e.target.value))}>
          {circuits.map((title, i) => <option key={title} value={i}>{title}</option>)}
        </select>
      </label>
      <AnalysisSelect analysis={analysis} parts={parts} onChange={(next) => { changed(); setAnalysis(next); }} />
      <button className="run" onClick={run} disabled={running}>
        {running ? "Running…" : "Run simulation"}
      </button>
      <button onClick={onReset}>Reset</button>
    </>
  );

  const settings = (
    <div className="settings">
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
      {part?.type === "bjt" && (
        <small>Where a manual offers BC108, BC109, BC147 or BC148 as an alternative, use BC107.</small>
      )}
      {part?.type === "opamp" && <small>Connect both supply pins, for example to +12 V and −12 V.</small>}
      {part?.type === "sine" && (
        <label>
          <input type="checkbox" checked={part.rectify ?? false}
                 onChange={(e) => edit({ ...part, rectify: e.target.checked })} />{" "}
          full-wave rectified
        </label>
      )}
      {anySelected ? (
        <div className="toolbar">
          {part && (
            <button
              onClick={() => update(part.id, { rotate: ((selected[0].data.rotate + 90) % 360) as 0 | 90 | 180 | 270 })}
            >
              Rotate
            </button>
          )}
          <button onClick={() => deleteElements({ nodes: selected, edges: edges.filter((e) => e.selected) })}>
            Delete
          </button>
        </div>
      ) : (
        <small>Drag from one terminal to another to wire. Select a part or wire to edit or delete it.</small>
      )}
      <AnalysisSettings key={analysis.type} analysis={analysis} parts={parts}
                        onChange={(next) => { changed(); setAnalysis(next); }} />
    </div>
  );

  return (
    <Layout
      palette={palette}
      toolbar={toolbar}
      circuit={
        <div className="canvas">
          {error && <p className="error overlay" role="alert">{error}</p>}
          <ResultContext.Provider value={result}>
            <ReactFlow
              nodes={nodes}
              edges={edges}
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
              // The mouse wheel scrolls the page; zoom with the buttons or by pinching.
              zoomOnScroll={false}
              preventScrolling={false}
            >
              <Background gap={20} />
              <Controls showInteractive={false} />
            </ReactFlow>
          </ResultContext.Provider>
        </div>
      }
      panel={
        <SidePanel
          settings={settings}
          tabs={[
            { id: "steps", label: "Steps", content: <ol>{setup.steps.map((s) => <li key={s}>{s}</li>)}</ol> },
            {
              id: "readings",
              label: "Readings",
              content: (
                <>
                  {measured_.length > 0 ? (
                    <ul>{measured_.map(([id, shown]) => <li key={id}><strong>{id}</strong>: {shown}</li>)}</ul>
                  ) : (
                    <p>{result ? "See the plots below the circuit." : "Run the simulation to take readings."}</p>
                  )}
                  {expected}
                </>
              ),
            },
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
      below={
        result && result.type !== "op" && (
          <>
            {result.type === "tran" && <Oscilloscope result={result} parts={parts} plot={setup.plot} />}
            {result.type === "ac" && analysis.type === "ac" && (
              <FrequencyResponse result={result} parts={parts} plot={setup.plot} source={analysis.source} />
            )}
          </>
        )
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
