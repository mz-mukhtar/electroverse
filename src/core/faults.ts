// Common faults on a board of the student's own, found by fixed rules with no
// circuit to compare with. Each gives a hint, not the answer, and none stops a run.

import type { Link } from "./bench";
import type { Problem } from "./check";
import { MAY_BE_OPEN, OUTPUTS, SOURCES, TERMINALS, type Analysis, type Part } from "./circuit";

/** Which net a terminal is on, when the parts named in `through` count as wires. */
function netsOf(links: Link[], through: Part[] = []) {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    while (parent.has(x)) x = parent.get(x)!;
    return x;
  };
  const join = (x: string, y: string) => {
    const [a, b] = [find(x), find(y)];
    if (a !== b) parent.set(a, b);
  };
  for (const l of links) join(`${l.source}.${l.sourceHandle}`, `${l.target}.${l.targetHandle}`);
  for (const part of through) join(`${part.id}.${TERMINALS[part.type][0]}`, `${part.id}.${TERMINALS[part.type][1]}`);
  return (part: Part, terminal: string) => find(`${part.id}.${terminal}`);
}

/** Whether current has any closed path, a voltmeter taking none. */
function hasLoop(parts: Part[], net: (part: Part, terminal: string) => string): boolean {
  const parent = new Map<string, string>();
  const find = (x: string): string => (parent.has(x) ? find(parent.get(x)!) : x);
  let looped = false;
  for (const part of parts) {
    if (part.type === "voltmeter" || part.type === "ground") continue;
    const [first, ...rest] = TERMINALS[part.type].map((t) => net(part, t));
    for (const other of rest) {
      const [a, b] = [find(first), find(other)];
      if (a === b) looped = true;
      else parent.set(a, b);
    }
  }
  return looped;
}

export function findFaults(parts: Part[], links: Link[], analysis: Analysis): Problem[] {
  if (!parts.length) return [];
  const faults: Problem[] = [];
  const say = (code: string, text: string, ...at: string[]) => faults.push({ code, text, parts: at });
  const net = netsOf(links);
  const wired = new Set(links.flatMap((l) => [`${l.source}.${l.sourceHandle}`, `${l.target}.${l.targetHandle}`]));
  const has = (part: Part, terminal: string) => wired.has(`${part.id}.${terminal}`);
  const isSource = (part: Part) => SOURCES.includes(part.type);

  if (!parts.some((p) => p.type === "ground"))
    say("no-ground", "There is no ground. Every circuit needs one point that counts as 0 V.");

  for (const part of parts) {
    const supply = part.type === "opamp" ? ["vcc", "vee"] : [];
    const needed = TERMINALS[part.type].filter((t) => !MAY_BE_OPEN[part.type]?.includes(t) && !supply.includes(t));
    const bare = needed.filter((t) => !has(part, t));
    if (bare.length)
      say("unconnected",
        bare.length === TERMINALS[part.type].length ? `${part.id} has no wires.`
          : `${part.id} has ${bare.length > 1 ? "terminals" : "a terminal"} with no wire.`, part.id);
    if (supply.length && (supply.some((t) => !has(part, t)) || net(part, "vcc") === net(part, "vee")))
      say("opamp-supply", `${part.id} is missing a supply. An op-amp needs both of its supply pins fed.`, part.id);
  }

  // An ammeter across a part: its ends are on the same two nets as the part's.
  const across = new Set<string>();
  for (const meter of parts) {
    if (meter.type !== "ammeter" || !has(meter, "+") || !has(meter, "-")) continue;
    const ends = [net(meter, "+"), net(meter, "-")];
    if (ends[0] === ends[1]) {
      say("ammeter-parallel", `${meter.id} has a wire across it, so the current goes round it.`, meter.id);
      continue;
    }
    const other = parts.find((p) => {
      if (p === meter || p.type === "voltmeter" || (TERMINALS[p.type].length !== 2 && p.type !== "bjt")) return false;
      const theirs = TERMINALS[p.type].map((t) => net(p, t));
      return ends.every((end) => theirs.includes(end));
    });
    if (other) {
      across.add(ends.sort().join(" "));
      say("ammeter-parallel", `${meter.id} is across ${other.id}. An ammeter goes in the path of the current, not across a part.`,
        meter.id, other.id);
    }
  }

  // A source joined to itself by wires, or by what has no resistance at DC.
  const straight = parts.filter((p) => p.type === "inductor" || p.type === "ammeter");
  const short = netsOf(links, straight);
  const loops: Part[] = [];
  for (const source of parts.filter(isSource)) {
    // An ammeter straight across it has been said already.
    if (across.has([net(source, "+"), net(source, "-")].sort().join(" "))) continue;
    const reach = netsOf(links, [...straight, ...loops]);
    if (short(source, "+") === short(source, "-") || reach(source, "+") === reach(source, "-"))
      say("shorted-source", `${source.id} is in a loop with no resistance. Its current would have no limit.`, source.id);
    else loops.push(source);
  }

  // A voltmeter in series: on one side of it something gets its current only through the meter.
  // Against ground, that is also how an open output is measured, so there it is said only when
  // the meter has left the circuit with no closed path at all.
  const grounds = new Set(parts.filter((p) => p.type === "ground").map((p) => net(p, "gnd")));
  const pins = parts.filter((p) => p.type !== "voltmeter" && p.type !== "ground")
    .flatMap((part) => TERMINALS[part.type].map((terminal) => ({ part, terminal, net: net(part, terminal) })));
  const driven = (p: (typeof pins)[number]) => p.terminal === OUTPUTS[p.part.type] || (p.part.type === "oneshot" && (p.terminal === "qn" || p.terminal === "cext"));
  const closed = hasLoop(parts, net);
  for (const meter of parts) {
    if (meter.type !== "voltmeter" || !has(meter, "+") || !has(meter, "-") || net(meter, "+") === net(meter, "-")) continue;
    const stranded = ["+", "-"].some((side) => {
      const [here, there] = [net(meter, side), net(meter, side === "+" ? "-" : "+")];
      const fed = pins.filter((p) => p.net === here);
      if (grounds.has(here) || (grounds.has(there) && closed) || fed.length !== 1 || driven(fed[0])) return false;
      // Across a part, or a source alone, is where a voltmeter belongs.
      return !pins.some((p) => p.part === fed[0].part && p.net === there);
    });
    if (stranded) say("voltmeter-series", `${meter.id} seems to be in series. A voltmeter goes across what it measures.`, meter.id);
  }

  if (analysis.type === "ac") {
    const source = parts.find((p) => p.id === analysis.source);
    if (!source || !isSource(source) || (source.type === "sine" && source.rectify))
      say("sweep-no-source", parts.some(isSource)
        ? "The AC sweep has no source to drive. Choose one under the analysis settings."
        : "The AC sweep has no source to drive. Put a source on the board.");
  }
  return faults;
}

export const codesOf = (problems: Problem[]) => [...new Set(problems.map((p) => p.code))];
