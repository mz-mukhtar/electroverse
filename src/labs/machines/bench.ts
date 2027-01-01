// The state of one virtual bench: what is connected, what the knobs say, whether
// the power is on, the readings table and the student's answers. No React here.

import { TRIP } from "./ratings";

export type Options = Record<string, string>;
export type Values = Record<string, number>;
export type Toggles = Record<string, boolean>;

export interface Settings {
  options: Options;
  values: Values;
  toggles: Toggles;
  /** What the bench remembers besides: a field's history, a current at switch-on. */
  memory: Values;
  /** Picks the unmarked terminals or the hidden connection group. */
  seed: number;
}

export interface Fault {
  code: string;
  text: string;
}

export interface Option {
  id: string;
  label: string;
  choices: [value: string, label: string][];
  /** Each row of the table says this choice, so changing it keeps the rows. */
  inRows?: boolean;
  show?: (options: Options) => boolean;
}

export interface Control {
  id: string;
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  start: number;
  /** A supply: it must be at zero before the power is switched on. */
  supply?: boolean;
  show?: (options: Options) => boolean;
}

/** A switch that is worked with the power on. */
export interface Toggle {
  id: string;
  /** What the button says when open and when closed. */
  open: string;
  closed: string;
  show?: (options: Options) => boolean;
}

export interface Meter {
  id: string;
  label: string;
  unit: string;
  digits: number;
  show?: (options: Options) => boolean;
}

export interface Column {
  key: string;
  label: string;
}

export interface Reading {
  /** By meter id. A meter not given reads zero. */
  meters: Record<string, number>;
  /** Further columns of a row, besides the meters and the controls. */
  row?: Record<string, number | string>;
  /** Something the student would see or hear. */
  note?: string;
  trip?: Fault;
}

export type Row = { no: number; data: Record<string, number | string> };

export interface Asked {
  options: Options;
  seed: number;
  rows: Row[];
  /** The reading chosen, for a result worked from one. */
  row?: Row;
  answers: Record<string, Answer>;
}

export interface Result {
  id: string;
  label: string;
  /** Within 5 %, or 10 % where the manual's method is itself approximate. */
  tolerance?: 0.05 | 0.1;
  /** The error allowed however small the value is. */
  absolute?: number;
  /** Worked from a reading the student chooses. */
  perRow?: boolean;
  choices?: [value: string, label: string][];
  show?: (options: Options) => boolean;
  /** Undefined when it cannot be worked yet. */
  expected: (asked: Asked) => number | string | undefined;
  /** For answers written out, such as pairs of terminals. */
  matches?: (text: string, asked: Asked) => boolean;
  method: string;
}

export interface Plotted {
  key: string;
  label: string;
  /** Worked from a row and the connections, when it is not a column. */
  of?: (data: Row["data"], options: Options) => number;
}

export interface GraphSpec {
  title: string;
  x: Plotted;
  y: Plotted[];
  /** Points only, where a line from one to the next would mean nothing. */
  marks?: boolean;
  show?: (options: Options) => boolean;
}

export interface PartSpec {
  id: string;
  label: string;
  options?: Option[];
  controls?: Control[];
  toggles?: Toggle[];
  meters: Meter[];
  columns: Column[];
  solve: (s: Settings) => Reading;
  /** What is remembered from the moment of switching on, and then at each change. */
  start?: (s: Settings) => Values;
  track?: (s: Settings) => Values;
  /** Why the power cannot be switched on yet. */
  interlock?: (s: Settings, answers: Record<string, Answer>) => Fault | undefined;
  /** Why a switch will not close. */
  refuse?: (toggle: string, s: Settings) => Fault | undefined;
  graphs?: GraphSpec[];
  results?: Result[];
  steps: string[];
  /** Tests on one and the same unmarked unit: "Take another" changes it for all of them. */
  unit?: string;
}

export interface Answer {
  text: string;
  tries: number;
  ok?: boolean;
  asked?: boolean;
  /** The reading it was worked from. */
  row?: number;
}

export interface PartState {
  options: Options;
  values: Values;
  toggles: Toggles;
  memory: Values;
  seed: number;
  rows: Row[];
  answers: Record<string, Answer>;
  next: number;
}

export interface State {
  part: string;
  powered: boolean;
  /** Why the breaker opened, or why something was refused. */
  fault?: Fault;
  parts: Record<string, PartState>;
}

export type Action =
  | { type: "part"; id: string }
  | { type: "option"; id: string; value: string }
  | { type: "value"; id: string; value: number }
  | { type: "toggle"; id: string }
  | { type: "power" }
  | { type: "record" }
  | { type: "delete"; no: number }
  | { type: "answer"; id: string; text: string }
  | { type: "row"; id: string; no: number }
  | { type: "check"; id: string }
  | { type: "method"; id: string }
  | { type: "renew"; seed: number };

export const freshPart = (part: PartSpec, seed = 1): PartState => ({
  options: Object.fromEntries((part.options ?? []).map((o) => [o.id, o.choices[0][0]])),
  values: Object.fromEntries((part.controls ?? []).map((c) => [c.id, c.start])),
  toggles: {},
  memory: {},
  seed,
  rows: [],
  answers: {},
  next: 1,
});

export const freshState = (parts: PartSpec[], seed = 1): State => ({
  part: parts[0].id,
  powered: false,
  parts: Object.fromEntries(parts.map((p) => [p.id, freshPart(p, seed)])),
});

export const shownOf = <T extends { show?: (options: Options) => boolean }>(list: T[] | undefined, options: Options) =>
  (list ?? []).filter((x) => !x.show || x.show(options));

const settings = ({ options, values, toggles, memory, seed }: PartState): Settings => ({ options, values, toggles, memory, seed });

/** What the meters show: nothing with the power off. */
export function readingOf(part: PartSpec, state: PartState, powered: boolean): Reading {
  const solved = powered ? part.solve(settings(state)) : { meters: {} };
  const meters = Object.fromEntries(shownOf(part.meters, state.options).map((m) => {
    const value = (solved.meters as Record<string, number>)[m.id] ?? 0;
    return [m.id, Number.isFinite(value) ? value : 0];
  }));
  return { ...solved, meters };
}

/** A row as the meters show it, so that a student works from the same figures. */
function rowOf(part: PartSpec, state: PartState, reading: Reading): Row["data"] {
  const data: Row["data"] = {};
  for (const control of shownOf(part.controls, state.options)) data[control.id] = state.values[control.id];
  for (const meter of shownOf(part.meters, state.options)) data[meter.id] = Number(reading.meters[meter.id].toFixed(meter.digits)) + 0;
  for (const option of part.options ?? []) {
    if (option.inRows) data[option.id] = option.choices.find(([v]) => v === state.options[option.id])![1];
  }
  for (const toggle of shownOf(part.toggles, state.options)) data[toggle.id] = state.toggles[toggle.id] ? toggle.closed : toggle.open;
  return { ...data, ...reading.row };
}

/** What an answer is worked from now. */
export function askedOf(state: PartState, result: Result): Asked {
  const answer = state.answers[result.id];
  const row = result.perRow
    ? state.rows.find((r) => r.no === answer?.row) ?? state.rows.at(-1)
    : undefined;
  return { options: state.options, seed: state.seed, rows: state.rows, row, answers: state.answers };
}

/** "13.4", "1.2k" or "12 %" as a number. */
export function numberOf(text: string): number {
  const match = /^\s*([-+−]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(k?)\s*%?\s*$/i.exec(text);
  if (!match) return NaN;
  return Number(match[1].replace("−", "-")) * (match[2] ? 1000 : 1);
}

export function isRight(result: Result, text: string, asked: Asked): boolean | undefined {
  if (result.matches) return result.matches(text, asked);
  const expected = result.expected(asked);
  if (expected === undefined) return undefined;
  if (typeof expected === "string") return text === expected;
  const given = numberOf(text);
  const allowed = Math.max((result.tolerance ?? 0.05) * Math.abs(expected), result.absolute ?? 0);
  return Math.abs(given - expected) <= allowed + 1e-12;
}

/** Marks no longer stand when what they were worked from has gone. */
const unmarked = (answers: Record<string, Answer>, gone: (a: Answer) => boolean) =>
  Object.fromEntries(Object.entries(answers).map(([id, a]) => [id, gone(a) ? { ...a, ok: undefined, row: undefined } : a]));

/** Would changing this selector lose anything? The page asks before it does. */
export function loses(part: PartSpec, state: PartState, option: string): boolean {
  if (part.options?.find((o) => o.id === option)?.inRows) return false;
  return state.rows.length > 0 || Object.values(state.answers).some((a) => a.text.trim() !== "");
}

const LIVE: Fault = { code: "live-rewiring", text: "Switch the power off first. A connection is never changed on a live circuit." };

export function reduce(parts: PartSpec[], state: State, action: Action): State {
  if (action.type === "part") {
    if (action.id === state.part) return state;
    return state.powered ? { ...state, fault: LIVE } : { ...state, part: action.id, fault: undefined };
  }
  const part = parts.find((p) => p.id === state.part)!;
  const now = state.parts[part.id];
  const put = (next: PartState, more: Partial<State> = {}): State =>
    ({ ...state, ...more, parts: { ...state.parts, [part.id]: next } });

  // After anything that changes what flows, the breaker may open.
  const settle = (next: PartState, fault?: Fault): State => {
    const tracked = part.track ? { ...next, memory: part.track(settings(next)) } : next;
    const { trip } = part.solve(settings(tracked));
    if (!trip) return put(tracked, { powered: true, fault });
    return put({ ...tracked, toggles: {} }, { powered: false, fault: trip });
  };

  switch (action.type) {
    case "option": {
      const option = part.options!.find((o) => o.id === action.id)!;
      if (state.powered) return { ...state, fault: LIVE };
      const options = { ...now.options, [action.id]: action.value };
      if (option.inRows) return put({ ...now, options, toggles: {} }, { fault: undefined });
      return put({ ...now, options, toggles: {}, memory: {}, rows: [], answers: {} }, { fault: undefined });
    }
    case "value": {
      const control = part.controls!.find((c) => c.id === action.id)!;
      if (!Number.isFinite(action.value)) return state;
      const value = Math.min(control.max, Math.max(control.min, action.value));
      const next = { ...now, values: { ...now.values, [action.id]: value } };
      return state.powered ? settle(next) : put(next, { fault: undefined });
    }
    case "toggle": {
      const closing = !now.toggles[action.id];
      const next = { ...now, toggles: { ...now.toggles, [action.id]: closing } };
      if (!state.powered) return put(next, { fault: undefined });
      const refused = closing ? part.refuse?.(action.id, settings(now)) : undefined;
      return refused ? { ...state, fault: refused } : settle(next);
    }
    case "power": {
      if (state.powered) return put({ ...now, toggles: {} }, { powered: false, fault: undefined });
      const raised = shownOf(part.controls, now.options).find((c) => c.supply && now.values[c.id] !== 0);
      if (raised)
        return { ...state, fault: { code: "supply-not-zero", text: `Turn “${raised.label}” down to zero before you switch on.` } };
      const refused = part.interlock?.(settings(now), now.answers);
      if (refused) return { ...state, fault: refused };
      return settle(part.start ? { ...now, memory: { ...now.memory, ...part.start(settings(now)) } } : now);
    }
    case "record": {
      if (!state.powered) return state;
      const data = rowOf(part, now, readingOf(part, now, true));
      return put({ ...now, rows: [...now.rows, { no: now.next, data }], next: now.next + 1 }, { fault: undefined });
    }
    case "delete":
      return put({ ...now, rows: now.rows.filter((r) => r.no !== action.no), answers: unmarked(now.answers, (a) => a.row === action.no) });
    case "answer": {
      const before = now.answers[action.id];
      return put({ ...now, answers: { ...now.answers, [action.id]: { ...before, tries: before?.tries ?? 0, text: action.text, ok: undefined } } });
    }
    case "row": {
      const before = now.answers[action.id] ?? { text: "", tries: 0 };
      return put({ ...now, answers: { ...now.answers, [action.id]: { ...before, row: action.no, ok: undefined } } });
    }
    case "check": {
      const result = part.results!.find((r) => r.id === action.id)!;
      const answer = now.answers[action.id];
      if (!answer?.text.trim()) return state;
      const asked = askedOf(now, result);
      const ok = isRight(result, answer.text, asked);
      if (ok === undefined) return state;
      return put({
        ...now,
        answers: { ...now.answers, [action.id]: { ...answer, ok, row: asked.row?.no, tries: answer.tries + (ok ? 0 : 1) } },
      });
    }
    case "method": {
      const before = now.answers[action.id] ?? { text: "", tries: 0 };
      return put({ ...now, answers: { ...now.answers, [action.id]: { ...before, asked: true } } });
    }
    case "renew": {
      if (state.powered) return { ...state, fault: LIVE };
      const same = parts.filter((p) => p === part || (part.unit && p.unit === part.unit));
      const renewed = Object.fromEntries(same.map((p) => [p.id, { ...freshPart(p, action.seed), options: state.parts[p.id].options }]));
      return { ...state, fault: undefined, parts: { ...state.parts, ...renewed } };
    }
  }
}

export const showsMethod = (answer?: Answer) => !!answer && (answer.tries >= 2 || !!answer.asked);

const amps = (a: number) => `${a.toFixed(a >= 100 ? 0 : 2)} A`;

/** The breaker, for a running current above 125 % of the rating. */
export function overload(current: number, rated: number, what: string): Fault | undefined {
  if (!(current > rated * TRIP + 1e-9)) return undefined;
  return {
    code: "machine-overcurrent",
    text: `${what} reached ${amps(current)}, more than 125 % of its rated ${amps(rated)}. The breaker opened and the power ` +
      "is off. Turn the supply down or reduce the load, then switch on again.",
  };
}
