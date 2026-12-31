import { describe, expect, it } from "vitest";
import type { Link } from "../src/core/bench";
import { checkCircuit, type Placed } from "../src/core/check";
import { SOURCES, TERMINALS, type Circuit } from "../src/core/circuit";
import type { Setup } from "../src/core/experiment";
import { circuits } from "../src/ui/setups";

const SETUPS = circuits().flatMap(({ lab, setups }) => (lab === "components" ? [] : setups.map((s) => [s.id, s] as [string, Setup])));

const linksOf = (c: Circuit): Link[] =>
  c.wires.map((w) => ({ source: w.from.part, sourceHandle: w.from.terminal, target: w.to.part, targetHandle: w.to.terminal }));
const boardOf = (setup: Setup): Placed[] =>
  setup.circuit.parts.map((part) => ({ part, rotate: setup.layout[part.id].rotate ?? 0 }));

/** The wires with every end renamed: the same as moving parts or turning them round. */
const renamed = (links: Link[], change: (end: string) => string): Link[] =>
  links.map((l) => {
    const [source, sourceHandle] = change(`${l.source}.${l.sourceHandle}`).split(".");
    const [target, targetHandle] = change(`${l.target}.${l.targetHandle}`).split(".");
    return { source, sourceHandle, target, targetHandle };
  });
const exchanged = (links: Link[], pairs: [string, string][]) => {
  const map = new Map(pairs.flatMap(([a, b]) => [[a, b], [b, a]]));
  return renamed(links, (end) => map.get(end) ?? end);
};
const kind = (part: object) => JSON.stringify({ ...part, id: "" });

/** Identical parts moved round, and every resistor, capacitor and inductor turned. */
function shuffled(setup: Setup): Link[] {
  const { parts } = setup.circuit;
  const names = new Map<string, string>();
  const { analysis } = setup.circuit;
  for (const part of parts) {
    // The source that a sweep drives has to stay where it is.
    const same = parts.filter((p) => kind(p) === kind(part) && (analysis.type !== "ac" || (p.id === analysis.source) === (part.id === analysis.source)));
    names.set(part.id, same[(same.indexOf(part) + 1) % same.length].id);
  }
  const flips = new Set(parts.filter((p) => ["resistor", "capacitor", "inductor"].includes(p.type)).map((p) => p.id));
  return renamed(linksOf(setup.circuit), (end) => {
    const [part, pin] = end.split(".");
    return `${names.get(part)}.${flips.has(part) ? (pin === "a" ? "b" : "a") : pin}`;
  });
}

/** Which net each terminal is on. */
function netsOf(links: Link[]) {
  const net = new Map<string, string>();
  const find = (x: string): string => (net.has(x) ? find(net.get(x)!) : x);
  for (const l of links) {
    const [a, b] = [find(`${l.source}.${l.sourceHandle}`), find(`${l.target}.${l.targetHandle}`)];
    if (a !== b) net.set(a, b);
  }
  return find;
}

const words = (setup: Setup, links: Link[]) => checkCircuit(setup.circuit, boardOf(setup), links);

it("covers every circuit on the bench", () => expect(SETUPS.length).toBeGreaterThan(95));

describe.each(SETUPS)("%s", (_, setup) => {
  const links = linksOf(setup.circuit);

  it("passes against itself, whichever way its wires run", () => {
    expect(words(setup, links)).toEqual({ ok: true, problems: [], more: 0, swapped: [] });
    // The same nets joined by other wires: each terminal straight to the first of its net.
    const find = netsOf(links);
    const ends = setup.circuit.parts.flatMap((p) => TERMINALS[p.type].map((t) => `${p.id}.${t}`));
    const star = ends.filter((e) => find(e) !== e).map((e) => {
      const [[target, targetHandle], [source, sourceHandle]] = [e.split("."), find(e).split(".")];
      return { source, sourceHandle, target, targetHandle };
    });
    expect(words(setup, star).ok).toBe(true);
  });

  it("passes with identical parts exchanged and resistors turned round", () => {
    const report = words(setup, shuffled(setup));
    expect(report.problems).toEqual([]);
    expect(report.ok).toBe(true);
  });

  it("asks for one thing when one wire is gone, and passes when it is done", () => {
    for (const start of [links, shuffled(setup)])
      for (const wire of start) {
        const left = start.filter((l) => l !== wire);
        const report = words(setup, left);
        const find = netsOf(left);
        const ends = [`${wire.source}.${wire.sourceHandle}`, `${wire.target}.${wire.targetHandle}`];
        if (find(ends[0]) === find(ends[1])) {
          expect(report.ok).toBe(true); // it was a second wire between the same places
          continue;
        }
        expect(report.ok).toBe(false);
        const bare = ends.filter((e) => !left.some((l) => `${l.source}.${l.sourceHandle}` === e || `${l.target}.${l.targetHandle}` === e));
        expect(report.problems.length, JSON.stringify(report.problems)).toBe(Math.max(1, bare.length));
        expect(report.more).toBe(0);
        for (const problem of report.problems)
          expect(problem.text).toMatch(bare.length ? /no wires?\.|The ground has no wire/ : /^Join .+ to .+\.$|The ground is in the wrong place/);
      }
  });

  it("names the wire to take away when there is one too many", () => {
    const find = netsOf(links);
    const ends = setup.circuit.parts.filter((p) => p.type === "resistor").map((p) => `${p.id}.a`);
    const pair = ends.flatMap((a) => ends.map((b) => [a, b])).find(([a, b]) => find(a) !== find(b));
    if (!pair) return;
    const [[source, sourceHandle], [target, targetHandle]] = pair.map((e) => e.split("."));
    const extra = { source, sourceHandle, target, targetHandle };
    const report = words(setup, [...links, extra]);
    expect(report.ok).toBe(false);
    expect(report.problems).toHaveLength(1);
    expect(report.problems[0].text).toMatch(/should not be joined here\.$|is shorted/);
  });

  it("says so when any one part with a direction is reversed", () => {
    for (const part of setup.circuit.parts) {
      const pins: readonly string[] = TERMINALS[part.type];
      if (pins.length < 2 || ["resistor", "capacitor", "inductor"].includes(part.type)) continue;
      const [a, b] = part.type === "bjt" ? ["c", "e"] : part.type === "nand" ? ["a", "out"] : pins;
      const report = words(setup, exchanged(links, [[`${part.id}.${a}`, `${part.id}.${b}`]]));
      if (report.ok) {
        // In a bridge of equal arms, a meter turned round is the same circuit seen from the other side.
        expect([setup.id, part.type]).toEqual(["open", "voltmeter"]);
        expect(report.swapped.length).toBeGreaterThan(0);
        continue;
      }
      expect(report.problems.map((p) => p.text), part.id).toHaveLength(1);
      expect(report.problems[0].text, part.id).toMatch(/wrong way round|are exchanged/);
      expect(report.problems[0].parts).toHaveLength(1);
    }
  });

  it("keeps the source that a sweep drives in its own place", () => {
    const { parts, analysis } = setup.circuit;
    if (analysis.type !== "ac") return;
    const source = parts.find((p) => p.id === analysis.source)!;
    expect(SOURCES).toContain(source.type);
    const twin = parts.find((p) => p !== source && kind(p) === kind(source));
    if (!twin) return;
    const report = words(setup, exchanged(links, [[`${source.id}.+`, `${twin.id}.+`], [`${source.id}.-`, `${twin.id}.-`]]));
    expect(report.ok).toBe(false);
    expect(report.problems.map((p) => p.text)).toEqual([
      `${source.id} is where ${twin.id} should be. They are alike, but the sweep drives ${source.id}, so exchange them.`]);
  });
});

describe("the words", () => {
  const find = (id: string) => SETUPS.find(([name]) => name === id)![1];
  const divider = find("divider");
  const [R1, R2] = ["R1", "R2"];
  const say = (setup: Setup, links: Link[], board = boardOf(setup)) => checkCircuit(setup.circuit, board, links).problems.map((p) => p.text);
  const link = (from: string, to: string): Link => {
    const [[source, sourceHandle], [target, targetHandle]] = [from.split("."), to.split(".")];
    return { source, sourceHandle, target, targetHandle };
  };

  it("starts with what is in the tray, then the ground", () => {
    const empty = checkCircuit(divider.circuit, [], []);
    expect(empty.problems.map((p) => p.text)).toEqual([
      "V1, R1 and R2 are still in the tray. Put them on the board.",
      "There is no ground. Every circuit needs one point at 0 V: take the ground from the tray.",
    ]);
    const long = checkCircuit(find("dc").circuit, [], []).problems[0].text;
    expect(long).toMatch(/^(\w+, ){3}\w+ and \d+ more are still in the tray/);
    const one = boardOf(divider).filter((p) => p.part.id !== R2);
    const left = linksOf(divider.circuit).filter((l) => l.source !== R2 && l.target !== R2);
    expect(say(divider, left, one)[0]).toBe("R2 is still in the tray. Put it on the board.");
  });

  it("names a terminal by where the student sees it", () => {
    const links = [link("V1.+", "R1.a"), link("R2.b", "V1.-"), link("V1.-", "GND.gnd")];
    const flat = boardOf(divider).map((p) => ({ ...p, rotate: 0 }));
    expect(say(divider, links, flat)).toEqual(["R1’s right end has no wire.", "R2’s left end has no wire."]);
    const turned = flat.map((p) => ({ ...p, rotate: 90 }));
    expect(say(divider, links, turned)).toEqual(["R1’s bottom end has no wire.", "R2’s top end has no wire."]);
  });

  it("finds a ground in the wrong place, and a shorted source", () => {
    const links = [link("V1.+", "R1.a"), link("R1.b", "R2.a"), link("R2.b", "V1.-"), link("R1.b", "GND.gnd")];
    expect(say(divider, links)).toEqual([expect.stringMatching(/^The ground is in the wrong place, at R1’s \w+ end\. It belongs at V1’s − end\.$/)]);
    const short = [...linksOf(divider.circuit), link("V1.+", "V1.-")];
    expect(say(divider, short)).toEqual(["V1 is shorted: its two ends are joined by wires. The current would have no limit."]);
  });

  it("says what a reversed part would do", () => {
    expect(say(divider, exchanged(linksOf(divider.circuit), [["V1.+", "V1.-"]]))).toEqual([
      "V1 is the wrong way round. It would give its voltage with the opposite sign."]);
    const half = find("half");
    const diode = half.circuit.parts.find((p) => p.type === "diode")!.id;
    expect(say(half, exchanged(linksOf(half.circuit), [[`${diode}.a`, `${diode}.k`]]))).toEqual([
      `${diode} is the wrong way round. It would block where it should conduct, and conduct where it should block.`]);
    const amplifier = find("without");
    const q = amplifier.circuit.parts.find((p) => p.type === "bjt")!.id;
    expect(say(amplifier, exchanged(linksOf(amplifier.circuit), [[`${q}.c`, `${q}.e`]]))).toEqual([
      `${q}’s collector and emitter are exchanged. It would still conduct, but with very little gain.`]);
    expect(say(amplifier, exchanged(linksOf(amplifier.circuit), [[`${q}.c`, `${q}.b`]]))[0]).toContain("could not amplify");
    const inverting = find("inverting");
    const u = inverting.circuit.parts.find((p) => p.type === "opamp")!.id;
    expect(say(inverting, exchanged(linksOf(inverting.circuit), [[`${u}.+`, `${u}.-`]]))[0]).toContain("feedback that should hold it steady");
    expect(say(inverting, exchanged(linksOf(inverting.circuit), [[`${u}.vcc`, `${u}.vee`]]))[0]).toContain("a real one would be destroyed");
  });

  it("leaves the open pin of a 555 alone, and names its pins by number", () => {
    const oneShot = find("one-shot");
    const links = linksOf(oneShot.circuit);
    expect(checkCircuit(oneShot.circuit, boardOf(oneShot), links).ok).toBe(true);
    expect(say(oneShot, [...links, link("U1.ctrl", "GND.gnd")])).toEqual([expect.stringMatching(/U1’s control pin \(5\) and the ground should not be joined here\.$/)]);
    expect(say(oneShot, links.filter((l) => l.targetHandle !== "reset"))).toEqual(["U1’s reset pin (4) has no wire."]);
    expect(say(oneShot, exchanged(links, [["U1.trig", "U1.out"]]))).toEqual([
      "U1’s trigger pin (2) and output (3) are exchanged. It could not work like this."]);
  });

  it("lets a NAND gate's inputs change places, but not its output", () => {
    const schmitt = find("nand-schmitt");
    // One input of the second gate is held by the source here, so its two inputs differ.
    const apart = { ...schmitt.circuit, wires: schmitt.circuit.wires.map((w) =>
      (w.to.part === "U2" && w.to.terminal === "b" ? { ...w, from: { part: "VIN", terminal: "+" } } : w)) };
    const links = linksOf(apart);
    expect(checkCircuit(apart, boardOf(schmitt), exchanged(links, [["U2.a", "U2.b"]])).ok).toBe(true);
    expect(checkCircuit(apart, boardOf(schmitt), exchanged(links, [["U2.a", "U2.out"]])).problems.map((p) => p.text)).toEqual([
      "U2’s first input and output are exchanged. It could not work like this."]);
  });

  it("points at the wire that should not be there", () => {
    const wrong = link("R1.a", "R2.a");
    const report = checkCircuit(divider.circuit, boardOf(divider), [...linksOf(divider.circuit), wrong]);
    expect(report.problems[0].text).toMatch(/^R1’s \w+ end and R2’s \w+ end should not be joined here\.$/);
    expect(report.problems[0].link).toBe(wrong);
  });

  it("shows at most three problems and counts the rest", () => {
    const bench = find("dc");
    const report = checkCircuit(bench.circuit, boardOf(bench), []);
    expect(report.problems).toHaveLength(3);
    expect(report.more).toBeGreaterThan(3);
  });

  it("tells which identical parts stand in each other's place", () => {
    const swap = exchanged(linksOf(divider.circuit), [["R1.a", "R2.a"], ["R1.b", "R2.b"]]);
    expect(checkCircuit(divider.circuit, boardOf(divider), swap)).toMatchObject({ ok: true, swapped: [["R1", "R2"], ["R2", "R1"]] });
  });

  it("looks at connections, not values: a value may be changed on the board", () => {
    const board = boardOf(divider).map((p) => (p.part.id === R1 ? { ...p, part: { ...p.part, value: 47 } as typeof p.part } : p));
    expect(checkCircuit(divider.circuit, board, linksOf(divider.circuit)).ok).toBe(true);
  });
});

describe("30 parts, 28 of them identical", () => {
  // A public project may be this large, and Check runs on the page itself.
  const parts: Circuit["parts"] = [
    { id: "V1", type: "vsource", value: 5 }, { id: "GND1", type: "ground" },
    ...Array.from({ length: 28 }, (_, i) => ({ id: `R${i}`, type: "resistor" as const, value: 1000 })),
  ];
  const board: Placed[] = parts.map((part) => ({ part, rotate: 0 }));
  /** Resistor i between the two nodes of edge i. */
  const graph = (edges: [number, number][]): Link[] => {
    const nodes: string[][] = Array.from({ length: Math.max(...edges.flat()) + 1 }, () => []);
    nodes[0].push("V1.-", "GND1.gnd");
    nodes[1].push("V1.+");
    edges.forEach(([a, b], i) => { nodes[a].push(`R${i}.a`); nodes[b].push(`R${i}.b`); });
    return nodes.flatMap((node) => node.slice(1).map((end) => {
      const [[source, sourceHandle], [target, targetHandle]] = [node[0].split("."), end.split(".")];
      return { source, sourceHandle, target, targetHandle };
    }));
  };
  const each = (n: number, edge: (i: number) => [number, number]) => Array.from({ length: n }, (_, i) => edge(i));
  const circulant = (step: number) => [...each(14, (i) => [i, (i + 1) % 14]), ...each(14, (i) => [i, (i + step) % 14])];
  const CASES: [string, [number, number][], [number, number][]][] = [
    ["one ring, built as two", each(28, (i) => [i, (i + 1) % 28]), each(28, (i) => (i < 14 ? [i, (i + 1) % 14] : [i, i === 27 ? 14 : i + 1]))],
    ["alike everywhere, crossed otherwise", circulant(4), circulant(5)],
    ["14 branches, one shorted", each(28, (i) => (i % 2 ? [2 + (i >> 1), 1] : [0, 2 + (i >> 1)])), each(28, (i) => (i === 27 ? [15, 0] : i % 2 ? [2 + (i >> 1), 1] : [0, 2 + (i >> 1)]))],
  ];

  it.each(CASES)("%s: is answered at once, right and wrong", (_, wanted, wrong) => {
    const target: Circuit = {
      parts, analysis: { type: "op" },
      wires: graph(wanted).map((l) => ({ from: { part: l.source, terminal: l.sourceHandle! }, to: { part: l.target, terminal: l.targetHandle! } })),
    };
    const start = performance.now();
    expect(checkCircuit(target, board, graph([...wanted].reverse())).ok).toBe(true);
    expect(checkCircuit(target, board, graph(wrong)).ok).toBe(false);
    expect(checkCircuit(target, board, graph(wrong).slice(0, 20)).ok).toBe(false);
    expect(checkCircuit(target, board, []).ok).toBe(false);
    // About 0.2 s together; it was up to 2 s for one of them.
    expect(performance.now() - start).toBeLessThan(1500);
  });
});
