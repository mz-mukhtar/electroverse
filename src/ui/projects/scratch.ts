// The board of the open lab before it is a project. It is kept for as long as
// the browser tab is, so that signing in or looking at another page loses nothing.

import { emptyDrawing, same, type Drawing } from "../../core/board";
import { TERMINALS } from "../../core/circuit";

const KEY = "electroverse.open";
/** Only where storage is switched off. */
let held: Drawing | undefined;

export function loadScratch(): Drawing {
  try {
    const { parts, wires, analysis } = JSON.parse(sessionStorage.getItem(KEY)!) as Drawing;
    if (Array.isArray(wires) && analysis?.type && parts.every((p) => p.part.type in TERMINALS)) return { parts, wires, analysis };
  } catch {
    // Nothing kept, or storage is switched off.
  }
  return held ?? emptyDrawing;
}

export function keepScratch(drawing: Drawing) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(drawing));
    held = undefined;
  } catch {
    held = drawing;
  }
}

/** Opens the open lab with this on its board, unless that would take away work the student wants to keep. */
export function openInLab(drawing: Drawing) {
  const there = loadScratch();
  if (there.parts.length && !same(there, drawing)
    && !window.confirm("The open lab has a board that is not saved as a project. Replace it with this circuit?")) return;
  keepScratch(drawing);
  window.location.hash = "#/open";
}

export function clearScratch() {
  held = undefined;
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}
