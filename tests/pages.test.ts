import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { available, CATALOGUE, groupOf, LABS } from "../src/ui/catalogue";
import { CONTENT } from "../src/ui/experiment/content";
import { ExperimentPage } from "../src/ui/experiment/ExperimentPage";
import { Home } from "../src/ui/Home";
import { LabPage } from "../src/ui/LabPage";
import { LabsPage } from "../src/ui/LabsPage";
import { parseRoute } from "../src/ui/route";
import { circuits } from "../src/ui/setups";
import { TopBar } from "../src/ui/TopBar";
import components from "../src/labs/components";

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

  it("has the steps, both ways in and every group of experiments", () => {
    for (const step of ["Read", "Predict", "Experiment", "Check"]) expect(html).toContain(`<h3>${step}</h3>`);
    expect(html).toContain('href="#/components">Meet the components</a>');
    expect(html).toContain('href="#/labs">Browse all labs</a>');
    for (const group of CATALOGUE.filter((g) => g.id)) expect(html).toContain(`class="labrow" href="#/labs/${group.id}"`);
  });

  it("counts the experiments from the catalogue", () => {
    expect(html).toContain(`With its ${CATALOGUE.reduce((n, g) => n + available(g).length, 0)} experiments`);
  });

  it("shows the divider with no reading of its own before the simulator answers", () => {
    expect(html).toContain("Resistance of R2");
    expect(html).toContain("The simulator reads …");
    expect(html).not.toContain("2.500");
  });
});

describe("labs page", () => {
  const html = renderToStaticMarkup(createElement(LabsPage, { preview: false }));

  it("names the groups by subject, in order", () => {
    expect(CATALOGUE.map((g) => g.title)).toEqual([
      "Circuit Basics", "Diodes and Transistors", "Amplifiers and Oscillators", "Digital Electronics", "Building Wiring",
      "Communication Systems", "Electrical Machines",
    ]);
  });

  it("lists the voltage divider last in Circuit Basics, at its old address", () => {
    expect(CATALOGUE[0].entries.at(-1)).toMatchObject({ id: "voltage-divider", lab: "divider", title: "Resistive voltage divider" });
    expect(html).not.toContain("#/labs/divider");
    const page = (lab: string) => renderToStaticMarkup(createElement(LabPage, { lab, preview: false }));
    expect(page("lab1")).toContain('href="#/labs/divider/voltage-divider"');
    expect(page("divider")).toBe(page("lab1"));
  });

  it("counts each lab's available experiments", () => {
    for (const group of CATALOGUE.filter((g) => g.id)) expect(html).toContain(`>${available(group).length} experiment`);
  });

  it("lists everything Coming once, in one folded section at the bottom", () => {
    const [before, planned] = html.split('<details class="planned">');
    expect(planned).toBeDefined();
    expect(html).not.toContain("<details class=\"planned\" open");
    expect(count(before, "Coming soon")).toBe(1); // the card about building your own
    const coming = entries.filter((e) => e.coming);
    expect(planned).toContain(`Coming soon (${coming.length})`);
    expect(planned).toContain("<h2>Electrical Machines</h2>");
    for (const e of coming) expect(count(planned, `<span>${e.title}</span>`), e.title).toBe(1);
    expect(planned).not.toContain("<a ");
  });

  it("announces the free lab in a card that opens nothing", () => {
    const card = /<section class="own-lab"[\s\S]*?<\/section>/.exec(html)![0];
    expect(card.replace(/<[^>]*>/g, "").trim()).toBe(
      "Build your own lab. Coming soon: choose any parts, build your own circuit and save it to your profile.");
    for (const control of ["<a", "<button", "href", "tabindex"]) expect(card).not.toContain(control);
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
    expect(html).toContain(`href="#/labs/${entry.lab}/${entry.id}"`);
  }
  expect(html).not.toContain(">Coming soon<");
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
    expect(html).toContain(`href="#/labs/${groupOf(lab)!.id}" title="Back to the lab"`);
    // A written page loads on demand; the others show their aim and steps at once.
    // Loaded already or still loading, depending on timing.
    expect(html).toMatch(CONTENT[id] ? /Loading the manual|id="section-/ : /Go to the experiment/);
    expect(html).not.toContain("Expected readings");
  });

  it("links to the previous and next available experiment", () => {
    const middle = show("lab1", "lab1-2", "manual");
    expect(middle).toContain('href="#/labs/lab1/lab1-1">← Previous');
    expect(middle).toContain('href="#/labs/lab1/lab1-3">Next');
    // The bench has no foot to the page: the header carries them too.
    const bench = show("lab1", "lab1-2", "experiment");
    expect(bench).toContain(">‹</a>");
    expect(bench).toContain(">›</a>");
    expect(bench).toContain('href="#/labs/lab1/lab1-1/experiment" aria-label="Previous: DC measurements');
    expect(bench).toContain('href="#/labs/lab1/lab1-3/experiment" aria-label="Next: Resistance measurement');
    expect(show("lab1", "lab1-1", "manual")).not.toContain("Previous:");
    // The planned digital entries are not steps on the way.
    expect(show("digital", "V-3", "manual")).not.toContain("Next:");
  });

  it("opens an empty board with this circuit's parts, and hides the expected readings", () => {
    const html = show("lab1", "lab1-1", "experiment");
    expect(html).toContain("Expected readings appear when your circuit has passed the check and you have run it.");
    expect(html).toContain('aria-pressed="true">Build it yourself</button>');
    expect(html).toContain('aria-pressed="false">Show circuit</button>');
    expect(html).toContain("Check my circuit");
    expect(html).not.toContain("<caption>Expected readings");
    const { parts } = circuits().find((c) => c.id === "lab1-1")!.setups[0].circuit;
    const tray = [...html.matchAll(/<li><button title="[^"]*click it, or drag it[\s\S]*?<span>(.*?)<\/span>/g)].map((m) => m[1]);
    expect(tray).toHaveLength(parts.length);
    expect(tray).toContain("R1 1 kΩ");
    expect(tray).toContain("Ground");
    expect(html).not.toContain('class="react-flow__node ');
    for (const tab of ["Steps", "Check", "Readings"]) expect(html).toContain(`>${tab}</button>`);
    expect(html).not.toContain(">Explain</button>");
    expect(html).toContain("Run circuit");
  });

  it("keeps the pages to try a component as they were: wired, with every part", () => {
    const html = renderToStaticMarkup(createElement(components.View, { selected: "diode", tab: "experiment" }));
    for (const group of ["Passive", "Sources", "Semiconductors", "Meters"]) expect(html).toContain(`<h3>${group}</h3>`);
    for (const text of ["Build it yourself", "Check my circuit"]) expect(html).not.toContain(text);
  });
});
