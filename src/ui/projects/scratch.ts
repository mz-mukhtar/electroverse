// The board of the open lab before it is a project. It is kept for as long as
// the browser tab is, so that signing in or looking at another page loses nothing.

import { emptyDrawing, type Drawing } from "../../core/board";
import { TERMINALS } from "../../core/circuit";

const KEY = "electroverse.open";

export function loadScratch(): Drawing {
  try {
    const { parts, wires, analysis } = JSON.parse(sessionStorage.getItem(KEY)!) as Drawing;
    if (Array.isArray(wires) && analysis?.type && parts.every((p) => p.part.type in TERMINALS)) return { parts, wires, analysis };
  } catch {
    // Nothing kept, or storage is switched off.
  }
  return emptyDrawing;
}

export function keepScratch(drawing: Drawing) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(drawing));
  } catch {
    // Without storage the board lasts until the page is left.
  }
}

export function clearScratch() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // As above.
  }
}
