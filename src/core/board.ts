// A board as it is saved: parts with their places, wires and the analysis,
// and for a project its documentation. Mirrors Board in api/projects.py.

import type { Analysis, Circuit, Part, Wire } from "./circuit";
import type { Placement } from "./experiment";

export interface PlacedPart {
  part: Part;
  x: number;
  y: number;
  /** Clockwise, in degrees. */
  rotate: NonNullable<Placement["rotate"]>;
}

export interface Drawing {
  parts: PlacedPart[];
  wires: Wire[];
  analysis: Analysis;
}

export interface Docs {
  aim: string;
  /** Null while it is still the list made from the board. */
  parts: string | null;
  steps: string;
  theory: string;
  observations: string;
}

export interface ProjectBoard extends Drawing {
  docs: Docs;
}

export const DOC_LIMIT = 5000;
export const noDocs: Docs = { aim: "", parts: null, steps: "", theory: "", observations: "" };
export const emptyDrawing: Drawing = { parts: [], wires: [], analysis: { type: "op" } };

export const circuitOf = ({ parts, wires, analysis }: Drawing): Circuit => ({ parts: parts.map((p) => p.part), wires, analysis });

/** JSON with every object's keys in order, so that the same content gives the same text. */
export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, v) => (v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));

export const same = (a: unknown, b: unknown) => canonical(a) === canonical(b);
