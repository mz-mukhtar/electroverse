import {
  addEdge, ConnectionMode, Controls, Handle, Position, ReactFlow, ReactFlowProvider,
  useEdgesState, useNodesState, type Connection, type Edge, type Node, type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Fit } from "../../ui/bench/CircuitDrawing";
import { minZoom } from "../../ui/phone";
import { createContext, useContext, useMemo, useState } from "react";
import { Layout, SidePanel } from "../../ui/experiment/Layout";
import { Steps } from "../../ui/experiment/Steps";
import { check, isSwitch, solve, type Kind, type Positions, type Report, type State, type Wire } from "./logic";
import type { WiringTask } from "./tasks";
import "./wiring.css";

type DeviceNodeType = Node<{ kind: Kind; mirrored?: boolean }, "device">;

const Board = createContext<{ state: State; positions: Positions; flip: (id: string) => void }>(null!);

/** Terminal positions in a 90 by 70 box: [x, y, side, label]. */
const PINS: Record<Kind, Record<string, [number, number, Position, string]>> = {
  supply: { L: [90, 20, Position.Right, "L"], N: [90, 50, Position.Right, "N"] },
  oneway: { a: [0, 35, Position.Left, ""], b: [90, 35, Position.Right, ""] },
  twoway: { com: [0, 35, Position.Left, "C"], l1: [90, 20, Position.Right, "1"], l2: [90, 50, Position.Right, "2"] },
  intermediate: {
    a1: [0, 20, Position.Left, "a1"], a2: [0, 50, Position.Left, "a2"],
    b1: [90, 20, Position.Right, "b1"], b2: [90, 50, Position.Right, "b2"],
  },
  // Lamp terminals are underneath, so wires between lamps do not cross them.
  lamp: { p: [30, 70, Position.Bottom, ""], q: [60, 70, Position.Bottom, ""] },
};

const NAMES: Record<Kind, string> = {
  supply: "220 V, 50 Hz", oneway: "one-way", twoway: "two-way", intermediate: "intermediate", lamp: "lamp",
};

function Symbol({ kind, down, lit }: { kind: Kind; down: boolean; lit: boolean }) {
  if (kind === "supply") return <path d="M25 35q10-18 20 0t20 0" />;
  if (kind === "lamp")
    return (
      <>
        <path d="M30 70V47M60 70V47" />
        <circle cx="45" cy="32" r="18" className={lit ? "lit" : ""} />
        <path d="M32 19L58 45M58 19L32 45" />
      </>
    );
  if (kind === "oneway")
    return <path d={down ? "M0 35H30L60 35H90" : "M0 35H30L58 18M60 35H90"} />;
  if (kind === "twoway") return <path d={`M0 35H30L60 ${down ? 50 : 20}M60 20H90M60 50H90`} />;
  return <path d={down ? "M0 20H30L60 50H90M0 50H30L60 20H90" : "M0 20H90M0 50H90"} />;
}

function DeviceNode({ id, data: { kind, mirrored } }: NodeProps<DeviceNodeType>) {
  const { state, positions, flip } = useContext(Board);
  const down = positions[id] ?? false;
  const lit = state.lit[id] ?? false;
  return (
    <div className={`device ${kind}`}>
      <svg viewBox="0 0 90 70" style={mirrored ? { transform: "scaleX(-1)" } : undefined}>
        <Symbol kind={kind} down={down} lit={lit} />
      </svg>
      {Object.entries(PINS[kind]).map(([pin, [at, y, facing, label]]) => {
        const x = mirrored ? 90 - at : at;
        const side = !mirrored ? facing : facing === Position.Left ? Position.Right : Position.Left;
        return (
        <div key={pin}>
          <Handle type="source" id={pin} position={side} style={side === Position.Bottom ? { left: x } : { top: y }}
                  title={`${id} ${label}`} />
          <span className="pin" style={{ top: y - 16, left: x === 0 ? 4 : x - 14 }}>{label}</span>
        </div>
        );
      })}
      <span className="name">{id === "S" ? "" : `${id} `}{NAMES[kind]}</span>
      {isSwitch({ id, kind }) && (
        <button className="nodrag nopan flip" onClick={() => flip(id)} aria-label={`Flip ${id}`}>
          {down ? "down" : "up"}
        </button>
      )}
      {kind === "lamp" && <span className="lamp-state">{lit ? "ON" : "off"}</span>}
    </div>
  );
}

const NODE_TYPES = { device: DeviceNode };

const toEdges = (wires: Wire[]): Edge[] =>
  wires.map(([a, b]) => {
    const [source, sourceHandle] = a.split(".");
    const [target, targetHandle] = b.split(".");
    return { id: `${a}--${b}`, source, sourceHandle, target, targetHandle };
  });

function Workbench({ task }: { task: WiringTask }) {
  const [nodes, , onNodesChange] = useNodesState<DeviceNodeType>(
    nodesOf(task),
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [positions, setPositions] = useState<Positions>({});
  const [report, setReport] = useState<Report>();
  const [tab, setTab] = useState("steps");

  const wires = useMemo(
    () => edges.map((e): Wire => [`${e.source}.${e.sourceHandle}`, `${e.target}.${e.targetHandle}`]),
    [edges],
  );
  const state = solve(task.devices, wires, positions);
  const flip = (id: string) => setPositions((p) => ({ ...p, [id]: !p[id] }));
  const shown = edges.map((e) => {
    const from = `${e.source}.${e.sourceHandle}`;
    const className = state.short && state.live.has(from) ? "short"
      : state.live.has(from) ? "live" : state.neutral.has(from) ? "neutral" : "";
    return { ...e, className };
  });

  function rewire(next: Edge[]) {
    setEdges(next);
    setReport(undefined);
  }

  const toolbar = (
    <>
      {task.solutions.map((s) => (
        <button key={s.name} onClick={() => rewire(toEdges(s.wires))}>Show {s.name}</button>
      ))}
      <button onClick={() => rewire([])}>Clear wires</button>
      {edges.some((e) => e.selected) && (
        <button onClick={() => rewire(edges.filter((e) => !e.selected))}>Delete wire</button>
      )}
    </>
  );
  const actions = (
    <button className="run" data-tour="run" onClick={() => { setReport(check(task.devices, wires)); setTab("readings"); }}>
      Check my wiring
    </button>
  );
  const lamps = task.devices.filter((d) => d.kind === "lamp");

  return (
    <Layout
      toolbar={toolbar}
      actions={actions}
      circuit={
      <div className="canvas wiring">
        <Board.Provider value={{ state, positions, flip }}>
          <ReactFlow
            nodes={nodes}
            edges={shown}
            nodeTypes={NODE_TYPES}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onDelete={() => setReport(undefined)}
            onConnect={(c: Connection) => rewire(addEdge(c, edges))}
            isValidConnection={(c) => c.source !== c.target || c.sourceHandle !== c.targetHandle}
            connectionMode={ConnectionMode.Loose}
            defaultEdgeOptions={{ type: "smoothstep", interactionWidth: 10 }}
            zoomOnScroll={false}
            preventScrolling={false}
            deleteKeyCode={["Backspace", "Delete"]}
            snapToGrid
            snapGrid={[10, 10]}
            fitView
            minZoom={minZoom()}
            fitViewOptions={{ maxZoom: 1.1, padding: "48px" }}
          >
            <Controls showInteractive={false} position="top-right" />
          </ReactFlow>
        </Board.Provider>
      </div>
      }
      panel={
        <SidePanel
          chosen={tab}
          onChoose={setTab}
          settings={
            <div className="settings">
              <p className="key"><i className="live" /> live <i className="neutral" /> neutral</p>
              <small>Drag from terminal to terminal to wire; press a switch to flip it.</small>
              {state.short && <p className="error" role="alert">Short circuit: live is connected to neutral with the switches as they are.</p>}
            </div>
          }
          tabs={[
            { id: "steps", label: "Steps", content: <Steps steps={task.steps} /> },
            {
              id: "readings",
              label: "Readings",
              content: (
                <>
                  <ul>{lamps.map((l) => <li key={l.id}><strong>{l.id}</strong>: {state.lit[l.id] ? "ON" : "off"}</li>)}</ul>
                  {!report && <p>Press “Check my wiring” to test every switch position.</p>}
                  {report && (
                    <div role="status">
                      <p><strong>{report.ok ? "Correct: every switch turns the lamps on and off." : "Not yet correct."}</strong></p>
                      <ul>{report.problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}</ul>
                      {report.warnings.map((w) => <p key={w} className="error">{w}</p>)}
                    </div>
                  )}
                </>
              ),
            },
          ]}
        />
      }
    />
  );
}

const nodesOf = (task: WiringTask): DeviceNodeType[] =>
  task.devices.map(({ id, kind, x, y, mirrored }) => ({
    id, type: "device", position: { x, y }, data: { kind, mirrored }, deletable: false,
  }));

/** The task's parts where they are mounted, with no wires: wiring them is the exercise. */
export function WiringDrawing({ task }: { task: WiringTask }) {
  const value = { state: solve(task.devices, [], {}), positions: {}, flip: () => {} };
  return (
    <figure className="drawing parts">
      <figcaption>The parts, before wiring</figcaption>
      <div className="canvas wiring" inert>
        <Board.Provider value={value}>
          <ReactFlowProvider>
            <ReactFlow defaultNodes={nodesOf(task)} nodeTypes={NODE_TYPES} nodesDraggable={false} nodesConnectable={false}
                       elementsSelectable={false} panOnDrag={false} zoomOnScroll={false} zoomOnPinch={false}
                       zoomOnDoubleClick={false} preventScrolling={false}>
              <Fit />
            </ReactFlow>
          </ReactFlowProvider>
        </Board.Provider>
      </div>
    </figure>
  );
}

export function WiringBoard({ task }: { task: WiringTask }) {
  return (
    <ReactFlowProvider>
      <Workbench task={task} />
    </ReactFlowProvider>
  );
}
