import {
  addEdge, ConnectionMode, Controls, getSmoothStepPath, Handle, Position, ReactFlow, ReactFlowProvider,
  useEdgesState, useNodesState, type Connection, type Edge, type Node, type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Fit } from "../../ui/bench/CircuitDrawing";
import { minZoom } from "../../ui/phone";
import { createContext, useContext, useMemo, useState } from "react";
import { Layout, SidePanel } from "../../ui/experiment/Layout";
import { Heading, SheetButton, type Signed } from "../../ui/print/PrintReport";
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

/** Where a terminal is, on a board as it is laid out, and which way its wire leaves. */
function pinAt(node: DeviceNodeType, pin: string) {
  const [at, y, facing] = PINS[node.data.kind][pin];
  const side = !node.data.mirrored ? facing : facing === Position.Left ? Position.Right : facing === Position.Right ? Position.Left : facing;
  return { x: node.position.x + (node.data.mirrored ? 90 - at : at), y: node.position.y + y, side };
}

/** The board as one drawing that scales, for paper: the parts where they are and every wire on them. */
export function WiringFigure({ nodes, edges, state, positions }: {
  nodes: DeviceNodeType[]; edges: Edge[]; state: State; positions: Positions;
}) {
  const wires = edges.flatMap((e) => {
    const [from, to] = [nodes.find((n) => n.id === e.source), nodes.find((n) => n.id === e.target)];
    if (!from || !to) return [];
    const [a, b] = [pinAt(from, e.sourceHandle!), pinAt(to, e.targetHandle!)];
    const [path] = getSmoothStepPath({ sourceX: a.x, sourceY: a.y, sourcePosition: a.side, targetX: b.x, targetY: b.y, targetPosition: b.side });
    return [{ path, ends: [a, b], colour: e.className ?? "" }];
  });
  // The drawing holds every part with its labels, and every wire.
  const xs = nodes.flatMap((n) => [n.position.x - 20, n.position.x + 110]);
  const ys = nodes.flatMap((n) => [n.position.y - 35, n.position.y + 110]);
  for (const { path } of wires) {
    const numbers = path.match(/-?\d+(?:\.\d+)?/g)!.map(Number);
    for (let i = 0; i + 1 < numbers.length; i += 2) {
      xs.push(numbers[i]);
      ys.push(numbers[i + 1]);
    }
  }
  const [left, top] = [Math.min(...xs) - 10, Math.min(...ys) - 10];
  const [width, height] = [Math.max(...xs) + 10 - left, Math.max(...ys) + 10 - top];
  return (
    <svg className="wiring-figure" viewBox={`${left} ${top} ${width} ${height}`} role="img" aria-label="The board and its wires">
      {wires.map(({ path, colour }, i) => <path key={i} className={`wire ${colour}`} d={path} />)}
      {nodes.map((node) => {
        const { id, position: { x, y }, data: { kind, mirrored } } = node;
        const down = positions[id] ?? false;
        const device = { id, kind };
        return (
          <g key={id}>
            <g className="symbol" transform={`translate(${x} ${y})${mirrored ? " translate(90 0) scale(-1 1)" : ""}`}>
              <Symbol kind={kind} down={down} lit={state.lit[id] ?? false} />
            </g>
            {Object.keys(PINS[kind]).map((pin) => {
              const at = pinAt(node, pin);
              const label = PINS[kind][pin][3];
              return (
                <g key={pin}>
                  <circle className="end" cx={at.x} cy={at.y} r="3" />
                  {label && <text className="pin" x={at.x + (at.side === Position.Left ? 5 : -5)} y={at.y - 6}
                                  textAnchor={at.side === Position.Left ? "start" : "end"}>{label}</text>}
                </g>
              );
            })}
            <text className="name" x={x + 45} y={kind === "lamp" ? y - 18 : y + 82} textAnchor="middle">{id === "S" ? "" : `${id} `}{NAMES[kind]}</text>
            {isSwitch(device) && <text x={x + 45} y={y + 96} textAnchor="middle">{down ? "down" : "up"}</text>}
            {kind === "lamp" && <text x={x + 45} y={y - 4} textAnchor="middle">{state.lit[id] ? "ON" : "off"}</text>}
          </g>
        );
      })}
    </svg>
  );
}

/** The report of a wiring task. A result is printed only while the wiring it was given for stands. */
export function WiringReport({ task, nodes, edges, state, positions, report, student, date }: Signed & {
  task: WiringTask; nodes: DeviceNodeType[]; edges: Edge[]; state: State; positions: Positions; report?: Report;
}) {
  return (
    <>
      <Heading title={task.title} which="Building Wiring" student={student} date={date} />
      <h2>Task</h2>
      <p>{task.objective}</p>
      <ol>{task.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <section className="whole">
        <h2>The board, {edges.length} {edges.length === 1 ? "wire" : "wires"}</h2>
        <WiringFigure nodes={nodes} edges={edges} state={state} positions={positions} />
        {state.short && <p>Short circuit: live is connected to neutral with the switches as drawn.</p>}
      </section>
      <section>
        <h2>Check</h2>
        {!report ? <p className="missing">The wiring has not been checked since it was last changed, so no result is printed.</p> : (
          <>
            <p><strong>{report.ok ? "Correct: every switch turns the lamps on and off." : "Not yet correct."}</strong></p>
            <ul>{report.problems.slice(0, 6).map((p) => <li key={p}>{p}</li>)}</ul>
            {report.warnings.map((w) => <p key={w}>{w}</p>)}
          </>
        )}
      </section>
      <p className="small">Made with ElectroVerse. Lamp states come from which terminals are connected; nothing was measured on hardware.</p>
    </>
  );
}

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
                  <SheetButton sheet={(signed) => (
                    <WiringReport task={task} nodes={nodes} edges={shown} state={state} positions={positions} report={report} {...signed} />
                  )} />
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
