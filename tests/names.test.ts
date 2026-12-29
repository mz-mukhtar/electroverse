// Course codes such as I-3, Lab II or Task 10 mean nothing to a new student.
// They stay in ids and addresses, and in the files' own notes on their source.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import components from "../src/labs/components";
import comms from "../src/labs/comms";
import dac from "../src/labs/digital/dac.json";
import discrete from "../src/labs/digital/discrete.json";
import oneshot from "../src/labs/digital/oneshot.json";
import schmitt from "../src/labs/digital/schmitt.json";
import timer from "../src/labs/digital/timer.json";
import { V2 } from "../src/labs/digital/circuits";
import { About } from "../src/ui/about/About";
import { CATALOGUE, LABS } from "../src/ui/catalogue";
import { CONTENT } from "../src/ui/experiment/content";
import { Home } from "../src/ui/Home";
import { Components } from "../src/ui/parts/Components";
import { ITEMS } from "../src/ui/parts/list";
import { SOLUTIONS } from "../src/ui/solution/content";
import { STOPS } from "../src/ui/tour";

const CODE = /(?<![\w#/-])(?:(?:I{1,3}|IV|V)[-‑–]\d+|M-\d+|Lab (?:I{1,3}|IV|V)|[Ww]orkshop|Task \d+|Exercise [IVX\d]+|Experiment [IVX\d]+)\b/;

/** Every text in some data, leaving out ids, addresses and the source notes. */
function texts(data: unknown): string[] {
  if (typeof data === "string") return [data];
  if (typeof data !== "object" || data === null) return [];
  return Object.entries(data).flatMap(([key, value]) => (["id", "lab", "source"].includes(key) ? [] : texts(value)));
}

it("finds a code when there is one", () => {
  for (const text of ["I-3: Bridge", "see Lab II", "Task 10: One lamp", "the II-2 bench", "M-3: Groups"]) expect(text).toMatch(CODE);
  for (const text of ["V-shaped", "a 4-bit counter", "Lab in your browser", "BC107-160", "I = 3 A", "−12 V"]) expect(text).not.toMatch(CODE);
});

it("shows no course code in any title, manual, solution, step, note or guide", () => {
  const all = [CATALOGUE, LABS.map((l) => [l.title, l.experiments]), components, comms, dac, discrete, oneshot, schmitt, timer, V2, CONTENT, SOLUTIONS,
               STOPS.map((s) => s.words(document_()))];
  const found = texts(all);
  expect(found.length).toBeGreaterThan(1000);
  for (const text of found) expect(text).not.toMatch(CODE);
});

it("shows none on the pages drawn from code", () => {
  const pages = [About, Home].map((page) => renderToStaticMarkup(createElement(page)));
  pages.push(...ITEMS.map((item) => renderToStaticMarkup(createElement(Components, { item: item.id }))));
  for (const html of pages) expect(html.replace(/<[^>]*>/g, " ")).not.toMatch(CODE);
});

/** The guide words its steps from what is on screen; an empty screen is a circuit bench. */
function document_() {
  return { querySelector: () => null } as unknown as ParentNode;
}
