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

const codes = (id: string) => usedIn(ITEMS.find((i) => i.id === id)!).map((e) => e.code);

describe("components and equipment", () => {
  it("lists seven components and five pieces of equipment", () => {
    expect(ITEMS.filter((i) => i.kind === "component").map((i) => i.id)).toEqual(
      ["resistor", "capacitor", "inductor", "diode", "zener", "transistor", "op-amp"]);
    expect(ITEMS.filter((i) => i.kind === "equipment").map((i) => i.id)).toEqual(
      ["breadboard", "power-supply", "multimeter", "function-generator", "oscilloscope"]);
  });

  it.each(ITEMS.map((i) => [i.id]))("%s has a draft page with the five headings", (id) => {
    expect(PAGES[id].reviewed).toBe(false);
    expect(PAGES[id].sections.map((s) => s.heading)).toEqual([...HEADINGS]);
    for (const section of PAGES[id].sections) expect(section.body.length).toBeGreaterThan(0);
  });

  it("works out which experiments use each from their circuits", () => {
    expect(codes("resistor")).toEqual(expect.arrayContaining(["I-1", "I-2", "I-3"]));
    expect(codes("inductor")).toEqual(expect.arrayContaining(["I-5", "I-6", "III-6"]));
    expect(codes("inductor")).not.toContain("I-1");
    expect(codes("op-amp")).toEqual(expect.arrayContaining(["III-4", "III-5", "V-3"]));
    expect(codes("transistor")).toContain("V-1");
    expect(codes("oscilloscope")).toContain("I-4");
    for (const item of ITEMS) expect(codes(item.id).length, item.id).toBeGreaterThan(0);
  });

  it("reads a resistor's colour code", () => {
    expect(written(ohmsOf(4, 7, 3))).toBe("47 kΩ"); // yellow, violet, orange
    expect(written(ohmsOf(1, 0, 2))).toBe("1 kΩ"); // brown, black, red
    expect(written(ohmsOf(1, 5, 3))).toBe("15 kΩ");
    expect(written(ohmsOf(2, 2, 0))).toBe("22 Ω");
  });

  it("has a circuit to try for each component, and none for equipment", () => {
    expect(components.experiments.map((e) => e.id)).toEqual(ITEMS.filter((i) => i.kind === "component").map((i) => i.id));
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
                        'href="#/components/resistor/try">Try it on the bench</a>', 'href="#/labs/lab1/lab1-3">I-3</a>'])
      expect(html).toContain(text);
    expect(html).toContain('src="/photos/resistor.jpg"');
    const meter = renderToStaticMarkup(createElement(Components, { item: "multimeter" }));
    expect(meter).not.toContain("Try it on the bench");
    expect(meter).not.toContain("Its symbol in a circuit");
  });
});
