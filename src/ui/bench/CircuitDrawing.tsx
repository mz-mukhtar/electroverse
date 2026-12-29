import { ConnectionMode, ReactFlow, ReactFlowProvider, useNodesInitialized, useReactFlow } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useEffect } from "react";
import type { Setup } from "../../core/experiment";
import "./bench.css";
import { leads, startEdges, startNodes } from "./flow";
import { PartNode } from "./PartNode";

const NODE_TYPES = { part: PartNode };

/** React Flow can only fit the drawing once its parts have been measured. */
export function Fit() {
  const measured = useNodesInitialized();
  const { fitView } = useReactFlow();
  useEffect(() => {
    if (measured) fitView({ maxZoom: 1, padding: "32px" });
  }, [measured, fitView]);
  return null;
}

/** A circuit to look at: nothing in it can be moved, wired or run. */
export function CircuitDrawing({ setup }: { setup: Setup }) {
  const edges = startEdges(setup);
  const red = leads(setup.circuit.parts, edges);
  return (
    <figure className="drawing">
      <figcaption>{setup.title}</figcaption>
      <div className="canvas">
        <ReactFlowProvider>
          <ReactFlow
            defaultNodes={startNodes(setup)}
            defaultEdges={edges.map((e) => (red.has(e) ? { ...e, className: "lead" } : e))}
            nodeTypes={NODE_TYPES}
            connectionMode={ConnectionMode.Loose}
            defaultEdgeOptions={{ type: "smoothstep" }}
            nodesDraggable={false}
            nodesConnectable={false}
            nodesFocusable={false}
            edgesFocusable={false}
            elementsSelectable={false}
            deleteKeyCode={null}
            panOnDrag={false}
            zoomOnScroll={false}
            zoomOnPinch={false}
            zoomOnDoubleClick={false}
            preventScrolling={false}
          >
            <Fit />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
    </figure>
  );
}
