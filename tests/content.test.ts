import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import discrete from "../src/labs/digital/discrete.json";
import type { Experiment } from "../src/core/experiment";
import { CONTENT, HEADINGS, parseContent } from "../src/ui/experiment/content";
import ContentManual from "../src/ui/experiment/ContentManual";
import { CATALOGUE, LABS } from "../src/ui/catalogue";

const ids = CATALOGUE.flatMap((g) => g.entries).filter((e) => e.lab).map((e) => e.id);
const render = (content: (typeof CONTENT)[string]) =>
  renderToStaticMarkup(createElement(ContentManual, { content, circuit: createElement("div", { id: "drawn" }), start: "#/x" }));

describe("manual pages", () => {
  it.each(Object.entries(CONTENT))("%s has the seven headings and renders", (id, content) => {
    expect(ids).toContain(id);
    expect(content.sections.map((s) => s.heading)).toEqual([...HEADINGS]);
    for (const section of content.sections) expect(section.body.length, section.heading).toBeGreaterThan(0);
    const html = render(content);
    expect(html).not.toContain("katex-error");
    expect(html).not.toContain("$$");
    // A formula with its $$ on the same line would be set small, as inline maths.
    const body = content.sections.map((x) => x.body).join("\n");
    expect(body).not.toMatch(/\$\$[^\n]+\$\$/);
    const displayed = body.split("\n").filter((line) => line.trim() === "$$").length / 2;
    expect(html.split('class="katex-display"').length - 1).toBe(displayed);
    // The drawing comes under Circuit, before the next heading.
    expect(html.indexOf('id="drawn"')).toBeGreaterThan(html.indexOf("<h2>Circuit</h2>"));
    expect(html.indexOf('id="drawn"')).toBeLessThan(html.indexOf("<h2>Apparatus</h2>"));
  });

  it("is marked as a draft unless the file says it was reviewed", () => {
    const page = (front: string) => parseContent(`${front}## Aim\n\nText with $x^2$.\n`);
    expect(render(page("---\nreviewed: true\n---\n"))).not.toContain("Draft, not yet checked");
    for (const front of ["---\nreviewed: false\n---\n", "", "---\nreviewed: yes\n---\n"])
      expect(render(page(front))).toContain("Draft, not yet checked");
    expect(render(page(""))).toContain('class="katex"');
  });

  it("does not run HTML written in a page", () => {
    const html = render(parseContent("## Aim\n\n<script>alert(1)</script>\n"));
    expect(html).not.toContain("<script>");
  });

  it("has the Wheatstone bridge, still a draft, with the corrected branch current", () => {
    expect(CONTENT["lab1-3"].reviewed).toBe(false);
    expect(CONTENT["lab1-3"].sections[2].body).toContain("\\frac{E}{R_1 + R_3}");
  });
});

it("names only setups that exist, when a page chooses which circuits to draw", () => {
  // The digital lab keeps V-1's circuits in its data file, under the id V-1.
  const experiments = [...LABS.flatMap((lab) => lab.experiments).filter((x) => x.id !== "V-1"), discrete as unknown as Experiment];
  for (const [id, { circuits }] of Object.entries(CONTENT)) {
    const setups = experiments.flatMap((x) => (x.id === id && "setups" in x ? (x as Experiment).setups.map((s) => s.id) : []));
    for (const circuit of circuits ?? []) expect(setups, `${id}: ${circuit}`).toContain(circuit);
  }
});

it("has a page for every experiment that can be opened, all of them drafts", () => {
  expect(Object.keys(CONTENT).sort()).toEqual(ids.filter((id) => CATALOGUE.flatMap((g) => g.entries).some((e) => e.id === id && !e.coming)).sort());
  for (const content of Object.values(CONTENT)) expect(content.reviewed).toBe(false);
});
