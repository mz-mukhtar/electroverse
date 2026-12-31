// "Rebuild this": wiring someone's circuit from its parts. The checking is the
// guided labs' own (check.ts), with the author's circuit in place of the lab's.

import type { Link } from "./bench";
import { circuitOf, type Drawing } from "./board";
import { checkCircuit } from "./check";
import type { Wire } from "./circuit";
import type { Setup } from "./experiment";
import { findFaults } from "./faults";

/** Also in api/public.py. */
export const MOST_PARTS = 30;

export const linksOf = (wires: Wire[]): Link[] =>
  wires.map(({ from, to }) => ({ source: from.part, sourceHandle: from.terminal, target: to.part, targetHandle: to.terminal }));

/** Why this circuit cannot be handed out to be rebuilt, or nothing. That it simulates, the server finds out. */
export function whyNotRebuild(board: Drawing): string | undefined {
  const parts = board.parts.map((p) => p.part);
  const grounds = parts.filter((p) => p.type === "ground").length;
  if (parts.length > MOST_PARTS) return `A circuit to rebuild has at most ${MOST_PARTS} parts. This one has ${parts.length}.`;
  if (!grounds) return "A circuit to rebuild needs a ground.";
  if (grounds > 1) return `A circuit to rebuild has one ground. This one has ${grounds}: join their wires to one of them.`;
  const links = linksOf(board.wires);
  const [fault] = findFaults(parts, links, board.analysis);
  if (fault) return `Check circuit finds something in this version: ${fault.text}`;
  if (!checkCircuit(circuitOf(board), board.parts, links).ok) return "The check does not recognise this circuit, so it could not tell when it is rebuilt.";
}

/** The author's circuit as a guided one: its parts wait in the tray under their own names. */
export const setupOf = (title: string, board: Drawing): Setup => ({
  id: "rebuild", title, steps: [], expected: [], circuit: circuitOf(board),
  layout: Object.fromEntries(board.parts.map(({ part, x, y, rotate }) => [part.id, { x, y, rotate }])),
});
