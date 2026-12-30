import readme from "../README.md?raw";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TERMINALS } from "../src/core/circuit";
import components from "../src/labs/components";
import { ohmsOf, written } from "../src/ui/parts/colour";
import { Components } from "../src/ui/parts/Components";
import { HEADINGS, PAGES } from "../src/ui/parts/content";
import { ITEMS, usedIn } from "../src/ui/parts/list";
import { parseRoute } from "../src/ui/route";

const users = (id: string) => usedIn(ITEMS.find((i) => i.id === id)!).map((e) => e.id);

describe("components and equipment", () => {
  it("lists eighteen components and eight pieces of equipment, under small headings", () => {
    expect(ITEMS.filter((i) => i.kind === "component").map((i) => i.id)).toEqual(
      ["resistor", "potentiometer", "capacitor", "inductor", "transformer", "diode", "zener", "led", "transistor",
       "op-amp", "timer-555", "nand-gate", "d-flip-flop", "one-shot", "counter", "lamp", "switch", "loudspeaker"]);
    expect(ITEMS.filter((i) => i.kind === "equipment").map((i) => i.id)).toEqual(
      ["breadboard", "power-supply", "function-generator", "decade-box",
       "multimeter", "ammeter-voltmeter", "galvanometer", "oscilloscope"]);
    expect(Object.keys(PAGES).sort()).toEqual(ITEMS.map((i) => i.id).sort());
    const list = renderToStaticMarkup(createElement(Components, {}));
    for (const { id } of ITEMS) expect(list.split(`href="#/components/${id}"`).length, id).toBe(2);
  });

  it("says in the README how many there are", () => {
    const count = (kind: string) => ITEMS.filter((i) => i.kind === kind).length;
    expect(readme.replace(/\s+/g, " ")).toContain(
      `**${ITEMS.length} component and equipment pages.** ${count("component")} components`);
    expect(readme.replace(/\s+/g, " ")).toContain(`and ${count("equipment")} pieces of equipment`);
  });

  it.each(ITEMS.map((i) => [i.id]))("%s has a draft page with the five headings", (id) => {
    expect(PAGES[id].reviewed).toBe(false);
    expect(PAGES[id].sections.map((s) => s.heading)).toEqual([...HEADINGS]);
    for (const section of PAGES[id].sections) expect(section.body.length).toBeGreaterThan(0);
  });

  it("works out which experiments use each from their circuits", () => {
    expect(users("resistor")).toEqual(expect.arrayContaining(["lab1-1", "lab1-2", "lab1-3"]));
    expect(users("inductor")).toEqual(expect.arrayContaining(["lab1-5", "lab1-6", "lab3-6"]));
    expect(users("inductor")).not.toContain("lab1-1");
    expect(users("op-amp")).toEqual(expect.arrayContaining(["lab3-4", "lab3-5", "V-3"]));
    expect(users("transistor")).toContain("V-1");
    expect(users("oscilloscope")).toContain("lab1-4");
    for (const item of ITEMS) expect(users(item.id).length, item.id).toBeGreaterThan(0);
  });

  // The apparatus tables of the manual pages, and what each item is called there.
  const APPARATUS: Record<string, RegExp> = {
    led: /\bLEDs?\b/, potentiometer: /variable resistor|kΩ variable|\| Rf \| 0 to /, transformer: /\| Transformer/, loudspeaker: /\| Loudspeaker/,
    "d-flip-flop": /\| SN7474/, counter: /\b4029\b/, lamp: /lamps? and holders?/, switch: /\| .*-way switch(es)? \|/,
    "decade-box": /decade/i, galvanometer: /\| Galvanometer/, "nand-gate": /SN7400/,
  };

  it.each(Object.entries(APPARATUS))("links %s to every experiment whose manual has it, and no other", (id, words) => {
    const manuals = import.meta.glob("../src/content/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const having = Object.entries(manuals)
      // V-2's table only points to the pages with a decade box; its steps are gates.
      .filter(([path, text]) => words.test(text) && !(id === "decade-box" && path.endsWith("/V-2.md")))
      .map(([path]) => path.replace(/^.*\/(.*)\.md$/, "$1"));
    expect(users(id).sort()).toEqual(having.sort());
  });

  it("reads a resistor's colour code", () => {
    expect(written(ohmsOf(4, 7, 3))).toBe("47 kΩ"); // yellow, violet, orange
    expect(written(ohmsOf(1, 0, 2))).toBe("1 kΩ"); // brown, black, red
    expect(written(ohmsOf(1, 5, 3))).toBe("15 kΩ");
    expect(written(ohmsOf(2, 2, 0))).toBe("22 Ω");
  });

  it("has a circuit to try for the seven parts that began with one, and none for equipment", () => {
    expect(components.experiments.map((e) => e.id)).toEqual(
      ["resistor", "capacitor", "inductor", "diode", "zener", "transistor", "op-amp"]);
    for (const experiment of components.experiments)
      for (const setup of experiment.setups) {
        const parts = new Map(setup.circuit.parts.map((p) => [p.id, p]));
        for (const wire of setup.circuit.wires)
          for (const { part, terminal } of [wire.from, wire.to]) expect(TERMINALS[parts.get(part)!.type]).toContain(terminal);
        expect(Object.keys(setup.layout).sort()).toEqual([...parts.keys()].sort());
      }
    // The resistor is tried on the voltage divider.
    expect(components.experiments[0].setups[0].id).toBe("divider");
  });

  it("has addresses for the list, a page and its bench", () => {
    expect(parseRoute("#/components", false)).toEqual({ page: "components" });
    expect(parseRoute("#/components/nothing", false)).toEqual({ page: "components" });
    expect(parseRoute("#/components/diode", false)).toEqual({ page: "components", item: "diode", bench: false });
    expect(parseRoute("#/components/diode/try", false)).toEqual({ page: "components", item: "diode", bench: true });
    expect(parseRoute("#/components/multimeter/try", false)).toEqual({ page: "components", item: "multimeter", bench: false });
    // The divider's old links still open.
    expect(parseRoute("#/divider/voltage-divider", false)).toMatchObject({ page: "experiment", experiment: "voltage-divider" });
  });

  it("shows a symbol, the draft label and the uses on a component's page", () => {
    const html = renderToStaticMarkup(createElement(Components, { item: "resistor" }));
    for (const text of ["Draft, not yet checked", "Its symbol in a circuit", "Read the colour code",
                        'href="#/components/resistor/try">Try it on the bench</a>', 'href="#/labs/lab1/lab1-3">Resistance measurement with a Wheatstone bridge</a>'])
      expect(html).toContain(text);
    expect(html).toContain('src="/photos/resistor.jpg"');
    const meter = renderToStaticMarkup(createElement(Components, { item: "multimeter" }));
    expect(meter).not.toContain("Try it on the bench");
    expect(meter).not.toContain("Its symbol in a circuit");
    const lamp = renderToStaticMarkup(createElement(Components, { item: "lamp" }));
    for (const text of ["Its symbol in a circuit", "Used in 4 experiments", 'href="#/labs/wiring/wiring-10"']) expect(lamp).toContain(text);
    expect(lamp).not.toContain("Try it on the bench");
  });
});
