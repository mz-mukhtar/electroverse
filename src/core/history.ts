// Undo and redo, as a list of whole boards. A run of typing in one field is one
// step, and so is one drag, because the bench records nothing while it lasts.

import { same, type Drawing } from "./board";

export interface History<T> {
  past: T[];
  present: T;
  future: T[];
  /** The field being typed in: further changes to it join the last step. */
  typing?: string;
}

const LIMIT = 100;

export const begin = <T>(present: T): History<T> => ({ past: [], present, future: [] });

export function record<T>(history: History<T>, next: T, typing?: string): History<T> {
  if (same(history.present, next)) return history;
  const { past, present } = history;
  if (typing && typing === history.typing && past.length) {
    // Typed back to where it began: there is no step left.
    if (same(past[past.length - 1], next)) return { past: past.slice(0, -1), present: next, future: [] };
    return { past, present: next, future: [], typing };
  }
  return { past: [...past, present].slice(-LIMIT), present: next, future: [], typing };
}

/** The field has been left, so typing in it again is a new step. */
export const seal = <T>(history: History<T>): History<T> => (history.typing ? { ...history, typing: undefined } : history);

export function undo<T>(history: History<T>): History<T> {
  const { past, present, future } = history;
  if (!past.length) return history;
  return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] };
}

export function redo<T>(history: History<T>): History<T> {
  const { past, present, future } = history;
  if (!future.length) return history;
  return { past: [...past, present], present: future[0], future: future.slice(1) };
}

/** Which typed field a change is in, if typing in one field is all that it is. */
export function typingIn(before: Drawing, after: Drawing): string | undefined {
  const numbersOnly = (a: object, b: object) => {
    const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
    const keys = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter((k) => !same(x[k] ?? null, y[k] ?? null));
    return keys.length && keys.every((k) => typeof y[k] === "number") ? keys.join() : undefined;
  };
  if (!same(before.wires, after.wires) || before.parts.length !== after.parts.length) return undefined;
  const changed = after.parts.flatMap((p, i) => (same(p, before.parts[i]) ? [] : [[before.parts[i], p]]));
  if (!same(before.analysis, after.analysis)) {
    if (changed.length || before.analysis.type !== after.analysis.type) return undefined;
    const field = numbersOnly(before.analysis, after.analysis);
    return field && `analysis.${field}`;
  }
  if (changed.length !== 1) return undefined;
  const [[was, is]] = changed;
  if (was.part.id !== is.part.id || was.x !== is.x || was.y !== is.y || was.rotate !== is.rotate) return undefined;
  const field = numbersOnly(was.part, is.part);
  return field && `${is.part.id}.${field}`;
}
