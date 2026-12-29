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
