import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { available, CATALOGUE, LABS } from "../src/ui/catalogue";
import { CONTENT } from "../src/ui/experiment/content";
import { ExperimentPage } from "../src/ui/experiment/ExperimentPage";
import { Home } from "../src/ui/Home";
import { LabPage } from "../src/ui/LabPage";
import { LabsPage } from "../src/ui/LabsPage";
import { parseRoute } from "../src/ui/route";
import { TopBar } from "../src/ui/TopBar";

const entries = CATALOGUE.flatMap((g) => g.entries);
const built = entries.filter((e) => e.lab);
const count = (html: string, text: string) => html.split(text).length - 1;

describe("routes", () => {
  it("reads the five kinds of address", () => {
    expect(parseRoute("", false)).toEqual({ page: "home" });
    expect(parseRoute("#/", false)).toEqual({ page: "home" });
    expect(parseRoute("#/labs", false)).toEqual({ page: "labs" });
    expect(parseRoute("#/about", false)).toEqual({ page: "about" });
    expect(parseRoute("#/labs/lab1", false)).toEqual({ page: "lab", lab: "lab1" });
    const manual = { page: "experiment", lab: "lab1", experiment: "lab1-2", tab: "manual" };
    expect(parseRoute("#/labs/lab1/lab1-2", false)).toEqual(manual);
    expect(parseRoute("#/labs/lab1/lab1-2/manual", false)).toEqual(manual);
    expect(parseRoute("#/labs/lab1/lab1-2/experiment", false)).toEqual({ ...manual, tab: "experiment" });
    expect(parseRoute("#/labs/lab1/lab1-2/solution", false)).toEqual({ ...manual, tab: "solution" });
  });

  it.each(built.map((e) => [e.lab!, e.id]))("still opens the old link #/%s/%s", (lab, id) => {
    const coming = entries.find((e) => e.id === id)!.coming;
    const opened = { page: "experiment", lab, experiment: id, tab: "manual" };
    for (const hash of [`#/${lab}/${id}`, `#/labs/${lab}/${id}`]) {
      expect(parseRoute(hash, false)).toEqual(coming ? { page: "lab", lab } : opened);
      expect(parseRoute(hash, true)).toEqual(opened);
    }
  });

  it("falls back for unknown addresses", () => {
    expect(parseRoute("#/labs/nothing", false)).toEqual({ page: "labs" });
    expect(parseRoute("#/labs/lab1/nothing", false)).toEqual({ page: "lab", lab: "lab1" });
    expect(parseRoute("#/labs/lab2/lab1-2", false)).toEqual({ page: "lab", lab: "lab2" });
  });
});

it("has Home, Labs and About in the top bar", () => {
  const html = renderToStaticMarkup(createElement(TopBar, { page: "lab" }));
  for (const text of ["ElectroVerse", ">Home<", ">About<"]) expect(html).toContain(text);
  expect(html.indexOf(">Home<")).toBeLessThan(html.indexOf(">Components<"));
  expect(html.indexOf(">Components<")).toBeLessThan(html.indexOf(">Labs<"));
  expect(html).toContain('<a href="#/labs" aria-current="page">Labs</a>');
  expect(html).toContain("Show me around</button>");
});

describe("home page", () => {
  const html = renderToStaticMarkup(createElement(Home));

  it("has the steps, both ways in and every lab, the divider after them", () => {
    for (const step of ["Read", "Predict", "Experiment", "Check"]) expect(html).toContain(`<h3>${step}</h3>`);
    expect(html).toContain('href="#/components">Meet the components</a>');
    expect(html).toContain('href="#/labs">Browse all labs</a>');
    for (const lab of LABS) expect(html).toContain(`class="labrow" href="#/labs/${lab.id}"`);
    expect(html.indexOf('href="#/labs/comms"')).toBeLessThan(html.indexOf('href="#/labs/divider"'));
  });

  it("counts the experiments from the catalogue", () => {
    expect(html).toContain(`Its ${CATALOGUE.reduce((n, g) => n + available(g).length, 0)} experiments`);
  });

  it("shows the divider with no reading of its own before the simulator answers", () => {
    expect(html).toContain("Resistance of R2");
    expect(html).toContain("The simulator reads …");
    expect(html).not.toContain("2.500");
  });
});

describe("labs page", () => {
  const html = renderToStaticMarkup(createElement(LabsPage, { preview: false }));

  it("lists the voltage divider after the labs, not as the place to start", () => {
    expect(html.indexOf('href="#/labs/lab1"')).toBeLessThan(html.indexOf('href="#/labs/divider"'));
    expect(html).not.toContain("Start here");
  });

  it("counts each lab's available experiments", () => {
    for (const group of CATALOGUE.filter((g) => g.id)) expect(html).toContain(`>${available(group).length} experiment`);
  });

  it("lists everything Coming once, in one folded section at the bottom", () => {
    const [before, planned] = html.split('<details class="planned">');
    expect(planned).toBeDefined();
    expect(html).not.toContain("<details class=\"planned\" open");
    expect(before).not.toContain("Coming");
    const coming = entries.filter((e) => e.coming);
    expect(count(planned, ">Coming<")).toBe(coming.length);
    expect(planned).not.toContain("<a ");
  });

  it("links the planned experiments only with ?preview", () => {
    const preview = renderToStaticMarkup(createElement(LabsPage, { preview: true }));
    for (const e of entries.filter((e) => e.coming && e.lab)) expect(preview).toContain(`href="#/labs/${e.lab}/${e.id}"`);
  });
});

it.each(CATALOGUE.filter((g) => g.id))("lists $title with a one-line aim each", (group) => {
  const html = renderToStaticMarkup(createElement(LabPage, { lab: group.id!, preview: false }));
  for (const entry of available(group)) {
    expect(entry.aim, entry.id).toBeTruthy();
    expect(entry.aim).not.toContain("\n");
    expect(html).toContain(`href="#/labs/${group.id}/${entry.id}"`);
  }
  expect(html).not.toContain(">Coming<");
});

describe("experiment pages", () => {
  const show = (lab: string, experiment: string, tab: "manual" | "experiment") =>
    renderToStaticMarkup(createElement(ExperimentPage, {
      lab: LABS.find((l) => l.id === lab)!, experiment, tab, preview: false,
    }));

  it.each(built.filter((e) => !e.coming).map((e) => [e.lab!, e.id]))("%s/%s has both tabs, breadcrumbs and a way back", (lab, id) => {
    const html = show(lab, id, "manual");
    expect(html).toContain(`href="#/labs/${lab}/${id}/manual" aria-current="page" data-tour="manual">Manual</a>`);
    expect(html).toContain(`href="#/labs/${lab}/${id}/experiment" data-tour="experiment">Experiment</a>`);
    expect(html).toContain(`href="#/labs/${lab}/${id}/solution" data-tour="solution">Solution</a>`);
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('href="#/" aria-label="ElectroVerse home"');
    expect(html).toContain(`href="#/labs/${lab}" title="Back to the lab"`);
    // A written page loads on demand; the others show their aim and steps at once.
    expect(html).toContain(CONTENT[id] ? "Loading the manual" : "Go to the experiment");
    expect(html).not.toContain("Expected readings");
  });

  it("links to the previous and next available experiment", () => {
    const middle = show("lab1", "lab1-2", "manual");
    expect(middle).toContain('href="#/labs/lab1/lab1-1">← Previous');
    expect(middle).toContain('href="#/labs/lab1/lab1-3">Next');
    // The bench has no foot to the page: the header carries them too.
    const bench = show("lab1", "lab1-2", "experiment");
    expect(bench).toContain(">‹ I-1</a>");
    expect(bench).toContain(">I-3 ›</a>");
    expect(bench).toContain('href="#/labs/lab1/lab1-1/experiment" aria-label="Previous: I-1');
    expect(bench).toContain('href="#/labs/lab1/lab1-3/experiment" aria-label="Next: I-3');
    expect(show("lab1", "lab1-1", "manual")).not.toContain("Previous:");
    // The planned Lab V entries are not steps on the way.
    expect(show("digital", "V-3", "manual")).not.toContain("Next:");
  });

  it("hides expected readings before the first run and groups the palette", () => {
    const html = show("lab1", "lab1-1", "experiment");
    expect(html).toContain("Expected readings appear after your first run.");
    expect(html).not.toContain("<caption>Expected readings");
    for (const group of ["Passive", "Sources", "Semiconductors", "Meters"]) expect(html).toContain(`<h3>${group}</h3>`);
    for (const tab of ["Steps", "Readings", "Explain"]) expect(html).toContain(`>${tab}</button>`);
    expect(html).toContain("Run circuit");
  });
});
