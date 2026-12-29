// Lamp switching is a question of what is connected to what, so it is answered
// by following wires and closed contacts. No voltages or currents are computed.

export type Kind = "supply" | "oneway" | "twoway" | "intermediate" | "lamp";

export interface Device {
  id: string;
  kind: Kind;
}

/** A wire between two terminals written as "device.terminal". */
export type Wire = [string, string];

export const TERMINALS: Record<Kind, string[]> = {
  supply: ["L", "N"],
  oneway: ["a", "b"],
  twoway: ["com", "l1", "l2"],
  intermediate: ["a1", "a2", "b1", "b2"],
  lamp: ["p", "q"],
};

export const isSwitch = (d: Device) => d.kind === "oneway" || d.kind === "twoway" || d.kind === "intermediate";

/** The pairs a switch joins in each of its two positions. */
export function contacts(kind: Kind, on: boolean): [string, string][] {
  if (kind === "oneway") return on ? [["a", "b"]] : [];
  if (kind === "twoway") return [["com", on ? "l2" : "l1"]];
  if (kind === "intermediate") return on ? [["a1", "b2"], ["a2", "b1"]] : [["a1", "b1"], ["a2", "b2"]];
  return [];
}

export type Positions = Record<string, boolean>;

export interface State {
  short: boolean;
  lit: Record<string, boolean>;
  /** Terminals connected to live or to neutral, for colouring the wires. */
  live: Set<string>;
  neutral: Set<string>;
}

export function solve(devices: Device[], wires: Wire[], positions: Positions): State {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    while ((parent.get(x) ?? x) !== x) x = parent.get(x)!;
    return x;
  };
  const join = (a: string, b: string) => {
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) parent.set(ra, rb);
  };
  for (const [a, b] of wires) join(a, b);
  for (const d of devices)
    for (const [a, b] of contacts(d.kind, positions[d.id] ?? false)) join(`${d.id}.${a}`, `${d.id}.${b}`);

  const supply = devices.find((d) => d.kind === "supply")!.id;
  const liveRoot = find(`${supply}.L`);
  const neutralRoot = find(`${supply}.N`);
  const short = liveRoot === neutralRoot;
  const all = devices.flatMap((d) => TERMINALS[d.kind].map((t) => `${d.id}.${t}`));
  const lit: Record<string, boolean> = {};
  for (const d of devices.filter((d) => d.kind === "lamp")) {
    const [p, q] = [find(`${d.id}.p`), find(`${d.id}.q`)];
    // Lit only when it sits between live and neutral; never during a short.
    lit[d.id] = !short && ((p === liveRoot && q === neutralRoot) || (p === neutralRoot && q === liveRoot));
  }
  return {
    short,
    lit,
    live: new Set(all.filter((t) => find(t) === liveRoot)),
    neutral: new Set(all.filter((t) => find(t) === neutralRoot)),
  };
}

export function everyPosition(devices: Device[]): Positions[] {
  return devices.filter(isSwitch).reduce<Positions[]>(
    (list, d) => list.flatMap((p) => [{ ...p, [d.id]: false }, { ...p, [d.id]: true }]),
    [{}],
  );
}

export interface Report {
  ok: boolean;
  problems: string[];
  warnings: string[];
}

/** Try every switch position: any one switch must turn all the lamps on or off together. */
export function check(devices: Device[], wires: Wire[]): Report {
  const switches = devices.filter(isSwitch);
  const lamps = devices.filter((d) => d.kind === "lamp");
  const describe = (p: Positions) => switches.map((s) => `${s.id} ${p[s.id] ? "down" : "up"}`).join(", ");
  const problems = new Set<string>();
  const warnings = new Set<string>();
  let everLit = false;

  for (const position of everyPosition(devices)) {
    const state = solve(devices, wires, position);
    if (state.short) {
      problems.add(`Short circuit between live and neutral with ${describe(position)}.`);
      continue;
    }
    const on = lamps.map((l) => state.lit[l.id]);
    everLit ||= on.some(Boolean);
    if (on.some((v) => v !== on[0])) problems.add(`The lamps do not switch together with ${describe(position)}.`);
    for (const lamp of lamps)
      if (!state.lit[lamp.id] && (state.live.has(`${lamp.id}.p`) || state.live.has(`${lamp.id}.q`)))
        warnings.add(`${lamp.id} is off but still connected to live: it is not safe to touch.`);
    for (const s of switches) {
      const flipped = solve(devices, wires, { ...position, [s.id]: !position[s.id] });
      if (flipped.short) continue;
      for (const lamp of lamps)
        if (flipped.lit[lamp.id] === state.lit[lamp.id])
          problems.add(`${s.id} does not switch ${lamp.id} with ${describe(position)}.`);
    }
  }
  if (!everLit) problems.add("No lamp lights in any switch position.");
  return { ok: problems.size === 0, problems: [...problems], warnings: [...warnings] };
}
