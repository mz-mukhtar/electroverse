// T: the report that "Print or save as PDF" gives.
import { writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { boardOf, button, createProject, link, NO_DOCS, part, run, tab } from "./support/bench";
import { another } from "./support/people";
import { expect, newAccount, signUp, test } from "./support/test";

/** An RC low-pass on a sine, spread wide enough that the board on screen would not fit a page. */
const RC = boardOf(
  [part("V1", "sine", 0, 100, { value: 5, frequency: 1000 }), part("R1", "resistor", 700, 0, { value: 1000 }),
   part("C1", "capacitor", 1500, 100, { value: 1e-7 }), part("VM1", "voltmeter", 1800, 100), part("GND1", "ground", 0, 900)],
  [link("V1.+", "R1.a"), link("R1.b", "C1.a"), link("C1.b", "GND1.gnd"), link("V1.-", "GND1.gnd"), link("VM1.+", "C1.a"), link("VM1.-", "C1.b")],
  { type: "tran", stop: 0.005, step: 0.00001 },
  { ...NO_DOCS, aim: "Smooth a **sine** with $\\tau = RC$.", observations: "Smaller, and later." });

/** Headless browsers have no print dialogue: count the times it would have opened. */
const watchPrint = (page: Page) => page.addInitScript(() => {
  (window as any).printed = 0;
  window.print = () => { (window as any).printed++; };
});

async function print(page: Page) {
  const before = await page.evaluate(() => (window as any).printed);
  await tab(page, "Readings");
  await button(page, "Print or save as PDF").click();
  await expect.poll(() => page.evaluate(() => (window as any).printed)).toBe(before + 1);
}

/** The PDF, and what is drawn in it: its page boxes, and how many lines its pages have. */
async function pdfOf(page: Page, name: string) {
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  writeFileSync(`e2e/screenshots/${name}-${test.info().project.name}.pdf`, pdf);
  const text = pdf.toString("latin1");
  let lines = 0;
  for (const m of text.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length;
    try {
      lines += (inflateSync(pdf.subarray(start, text.indexOf("endstream", start))).toString("latin1").match(/^-?[\d.]+ -?[\d.]+ l$/gm) ?? []).length;
    } catch {
      // A font or an image that is packed otherwise.
    }
  }
  return { boxes: [...text.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number)), lines };
}

/** What would be on paper, looked at as a page is laid out for printing. */
async function onPaper(page: Page) {
  const size = page.viewportSize()!;
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: 680, height: 1000 }); // 180 mm
  const found = await page.evaluate(() => {
    const seen = (el: Element) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility === "visible"; };
    const figure = document.querySelector(".paper .circuit-figure")!.getBoundingClientRect();
    return {
      controls: [...document.querySelectorAll("button, select, input, textarea, nav, header, [role=tab], .palette, .react-flow")].filter(seen).map((el) => el.outerHTML.slice(0, 80)),
      text: (document.querySelector(".paper") as HTMLElement).innerText,
      charts: [...document.querySelectorAll(".paper .chart svg")].filter(seen).length,
      figure: { left: figure.left, right: figure.right, height: figure.height },
      wide: [...document.querySelectorAll(".paper *")].filter((el) => el.getBoundingClientRect().right > 681).map((el) => el.tagName),
    };
  });
  await page.emulateMedia({ media: null });
  await page.setViewportSize(size);
  expect(found.controls).toEqual([]);
  expect(found.wide).toEqual([]);
  expect(found.figure.left).toBeGreaterThanOrEqual(0);
  expect(found.figure.height).toBeLessThan(600);
  return found;
}

const A4 = [0, 0, 595, 842];
const isA4 = (boxes: number[][]) => {
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) box.forEach((v, i) => expect(Math.abs(v - A4[i])).toBeLessThan(1.5));
};

test("T: a project's report is A4, with its graphs and without the page round it", async ({ page }) => {
  await watchPrint(page);
  await signUp(page, newAccount("Abebe"));
  const { id } = await createProject(page, "Low pass", RC);
  await page.goto(`/#/projects/${id}`);
  expect((await run(page)).status()).toBe(200);
  await print(page);
  const seen = await onPaper(page);
  for (const words of ["Low pass", "Name: Abebe", "Date:", "R1", "1 kΩ", "100 nF", "Transient analysis, 0 s to 5 ms", "RMS", "Smaller, and later."])
    expect(seen.text).toContain(words);
  expect(seen.charts).toBeGreaterThan(0);
  const pdf = await pdfOf(page, "report-project");
  isA4(pdf.boxes);
  expect(pdf.lines).toBeGreaterThan(400); // the trace has some five hundred points

  // Changed since: the old readings and graphs are not printed.
  await button(page, "Circuit").click(); // the plots lie over it
  await page.locator('.react-flow__node[data-id="R1"]').click();
  await page.locator(".editor").getByLabel(/^R1 resistance/).fill("2k");
  await page.locator(".editor").getByLabel(/^R1 resistance/).blur();
  await print(page);
  const after = await onPaper(page);
  expect(after.text).toContain("changed since it was last run");
  expect(after.text).toContain("2 kΩ");
  expect(after.charts).toBe(0);
  expect((await pdfOf(page, "report-changed")).lines).toBeLessThan(200);
  // The page is itself again at the next touch.
  await tab(page, "Documentation");
  await expect(page.locator(".paper")).toHaveCount(0);
});

test("T: a guided experiment's report, signed out, with a line for the name", async ({ page }) => {
  await watchPrint(page);
  await page.goto("/#/labs/lab2/lab2-2/experiment");
  await button(page, "Show circuit").click();
  expect((await run(page)).status()).toBe(200);
  await page.getByLabel("Notes for your report").fill("The diode opens at about 0.7 V.");
  await print(page);
  const seen = await onPaper(page);
  for (const words of ["Name:", "Notes", "The diode opens at about 0.7 V.", "Expected readings"]) expect(seen.text).toContain(words);
  await expect(page.locator(".paper .blank")).toHaveCount(1);
  isA4((await pdfOf(page, "report-guided")).boxes);
});

test("T: on a live board, a change by someone else makes the readings old", async ({ page, browser, watch }) => {
  test.setTimeout(120_000);
  await watchPrint(page);
  await signUp(page, newAccount("Abebe"));
  const { id } = await createProject(page, "Shared", RC);
  const { token } = await (await page.context().request.post(`/api/projects/${id}/invites`, { data: { role: "editor" } })).json();
  const sara = await another(browser, page, watch.attach, "Sara");
  expect((await sara.context().request.post("/api/invites/join", { data: { token } })).ok()).toBe(true);
  await page.goto(`/#/projects/${id}`);
  await expect(page.locator(".save-state")).toHaveText("Saved");
  expect((await run(page)).status()).toBe(200);
  await print(page);
  expect((await onPaper(page)).charts).toBeGreaterThan(0);

  await sara.goto(`/#/projects/${id}`);
  await expect(sara.locator(".save-state")).toHaveText("Saved");
  await sara.locator('.react-flow__node[data-id="R1"]').click();
  await sara.locator(".editor").getByLabel(/^R1 resistance/).fill("3k");
  await expect(page.locator('.react-flow__node[data-id="R1"]')).toContainText("3 kΩ");
  await print(page);
  const seen = await onPaper(page);
  expect(seen.text).toContain("changed since it was last run");
  expect(seen.charts).toBe(0);
  await sara.context().close();
});
