import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { About } from "../src/ui/about/About";

const page = renderToStaticMarkup(createElement(About));

it("credits the simulators and the bench with their licences", () => {
  for (const text of ["ngspice", "3-clause BSD", "React Flow", "MIT licence", "DigitalJS", "2-clause BSD"])
    expect(page).toContain(text);
  expect(page).toContain("webkid GmbH");
  expect(page).toContain("Marek Materzok");
});

it("says the models are generic and nothing was measured", () => {
  expect(page).toContain("The device models are generic.");
  expect(page).toContain("Nothing was measured on hardware.");
});

it("credits what draws the manual pages", () => {
  for (const text of ["react-markdown", "remark-math", "rehype-katex", "KaTeX"]) expect(page).toContain(text);
});

it("credits both fonts with their licence", () => {
  for (const text of ["Barlow", "Source Serif 4", "SIL Open Font License 1.1", "The Barlow Project Authors"])
    expect(page).toContain(text);
});

it("credits the guide", () => {
  for (const text of ["driver.js", "Kamran Ahmed"]) expect(page).toContain(text);
});

it("says what it is, how it works, what is inside and who made it, in that order", () => {
  const headings = [...page.matchAll(/<h2>(.*?)<\/h2>/g)].map((m) => m[1]);
  expect(headings).toEqual([
    "What it is, and who it is for", "How an experiment works", "What is inside", "How it works",
    "What the results are, and are not", "Who made it",
  ]);
  expect(page).toContain('BSc thesis by <a href="https://github.com/mz-mukhtar">Mahi Zeki Mukhtar</a> and Dagim Getachew, Addis Ababa');
  expect(page).toContain("follow the laboratory manuals of the School of Electrical and Computer Engineering, Addis Ababa");
});

it("keeps software and licences last, in one list that opens closed", () => {
  const [before, software] = page.split('<details class="software">');
  expect(software).toContain("<summary>Software and licences</summary>");
  expect(before).toContain("Who made it");
  expect(page).not.toContain("<details open");
});
