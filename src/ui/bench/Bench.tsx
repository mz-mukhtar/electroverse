import {
  addEdge, Background, ConnectionMode, Controls, ReactFlow, ReactFlowProvider,
  useEdgesState, useNodesInitialized, useNodesState, useReactFlow, type Connection, type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect, useRef, useState } from "react";
import { newPart, toCircuit } from "../../core/bench";
import { terminalKey, type PartType, type SimulationResult } from "../../core/circuit";
import type { Setup } from "../../core/experiment";
import { simulate } from "../../core/simulate";
import { parseValue } from "../../core/units";
import "./bench.css";
import { PartNode, ResultContext, type PartNodeType } from "./PartNode";

const NODE_TYPES = { part: PartNode };
const FIT = { maxZoom: 1.1, padding: 0.2 };

const PALETTE: [PartType, string][] = [
  ["resistor", "Resistor"],
  ["vsource", "DC source"],
  ["ground", "Ground"],
  ["voltmeter", "Voltmeter"],
  ["ammeter", "Ammeter"],
];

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

function Workbench({ setup, onReset }: { setup: Setup; onReset: () => void }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(startNodes(setup));
  const [edges, setEdges, onEdgesChange] = useEdgesState(startEdges(setup));
  const [result, setResult] = useState<SimulationResult>();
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
      const reply = await simulate(toCircuit(nodes.map((n) => n.data.part), edges));
      if (version.current === sent) setResult(reply);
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

  function setValue(text: string) {
    const value = parseValue(text);
    if (value === undefined || !part || !("value" in part) || value === part.value) return;
    changed();
    update(part.id, { part: { ...part, value } });
  }

  return (
    <div className="bench">
      <div className="toolbar">
        {PALETTE.map(([type, label]) => (
          <button key={type} onClick={() => add(type)}>+ {label}</button>
        ))}
        <span className="spacer" />
        <button className="run" onClick={run} disabled={running}>
          {running ? "Running…" : "Run simulation"}
        </button>
        <button onClick={onReset}>Reset</button>
      </div>
      <div className="toolbar">
        {part && "value" in part && (
          <label>
            {part.id} {part.type === "resistor" ? "resistance (Ω)" : "voltage (V)"}{" "}
            <input
              key={part.id}
              defaultValue={String(part.value)}
              onChange={(e) => setValue(e.target.value)}
              onBlur={(e) => (e.target.value = String(part.value))}
            />
          </label>
        )}
        {part && (
          <button
            onClick={() => update(part.id, { rotate: ((selected[0].data.rotate + 90) % 360) as 0 | 90 | 180 | 270 })}
          >
            Rotate
          </button>
        )}
        {anySelected && (
          <button onClick={() => deleteElements({ nodes: selected, edges: edges.filter((e) => e.selected) })}>
            Delete
          </button>
        )}
        {!anySelected && (
          <small>Drag from one terminal to another to wire. Select a part or wire to edit or delete it.</small>
        )}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="canvas">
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
          >
            <Background gap={20} />
            <Controls showInteractive={false} />
          </ReactFlow>
        </ResultContext.Provider>
      </div>
    </div>
  );
}

export function Bench({ setup }: { setup: Setup }) {
  // Reset remounts the bench, so it opens exactly as it did the first time.
  const [resets, setResets] = useState(0);
  return (
    <ReactFlowProvider key={resets}>
      <Workbench setup={setup} onReset={() => setResets((n) => n + 1)} />
    </ReactFlowProvider>
  );
}
