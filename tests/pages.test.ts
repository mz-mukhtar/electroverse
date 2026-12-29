import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { available, CATALOGUE, LABS } from "../src/ui/catalogue";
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
    expect(parseRoute("#/labs/lab1/lab1-2", false)).toEqual({ page: "experiment", lab: "lab1", experiment: "lab1-2" });
  });

  it.each(built.map((e) => [e.lab!, e.id]))("still opens the old link #/%s/%s", (lab, id) => {
    const coming = entries.find((e) => e.id === id)!.coming;
    const opened = { page: "experiment", lab, experiment: id };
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
  expect(html).toContain('<a href="#/labs" aria-current="page">Labs</a>');
});

it("has the steps, the divider button and every lab on the home page", () => {
  const html = renderToStaticMarkup(createElement(Home));
  for (const step of ["Read", "Predict", "Experiment", "Check"]) expect(html).toContain(`<strong>${step}</strong>`);
  expect(html).toContain('href="#/labs/divider/voltage-divider">Open the voltage divider</a>');
  for (const lab of LABS) expect(html).toContain(`class="card" href="#/labs/${lab.id}"`);
});

describe("labs page", () => {
  const html = renderToStaticMarkup(createElement(LabsPage, { preview: false }));

  it("puts the divider first, as the place to start", () => {
    expect(html.indexOf('href="#/labs/divider"')).toBeLessThan(html.indexOf('href="#/labs/lab1"'));
    expect(count(html, "Start here")).toBe(1);
    expect(html.indexOf("Start here")).toBeLessThan(html.indexOf('href="#/labs/lab1"'));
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
