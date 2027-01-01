// T: the report that "Print or save as PDF" gives.
import type { Page } from "@playwright/test";
import { boardOf, button, createProject, link, NO_DOCS, part, run, tab } from "./support/bench";
import { another } from "./support/people";
import { isA4, onReport, pdfOf, print, watchPrint } from "./support/print";
import { expect, newAccount, signUp, test } from "./support/test";

/** An RC low-pass on a sine, spread wide enough that the board on screen would not fit a page. */
const RC = boardOf(
  [part("V1", "sine", 0, 100, { value: 5, frequency: 1000 }), part("R1", "resistor", 700, 0, { value: 1000 }),
   part("C1", "capacitor", 1500, 100, { value: 1e-7 }), part("VM1", "voltmeter", 1800, 100), part("GND1", "ground", 0, 900)],
  [link("V1.+", "R1.a"), link("R1.b", "C1.a"), link("C1.b", "GND1.gnd"), link("V1.-", "GND1.gnd"), link("VM1.+", "C1.a"), link("VM1.-", "C1.b")],
  { type: "tran", stop: 0.005, step: 0.00001 },
  { ...NO_DOCS, aim: "Smooth a **sine** with $\\tau = RC$.", observations: "Smaller, and later." });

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

test("T: a wiring report has the board and the check, and no result once a wire has changed", async ({ page }) => {
  await watchPrint(page);
  await page.goto("/#/labs/wiring/wiring-11/experiment");
  await button(page, "Show system I").click();
  await button(page, "Check my wiring").click();
  await print(page);
  const seen = await onReport(page);
  for (const words of ["Two lamps from two places", "Name:", "Date:", "The board,", "Correct: every switch"]) expect(seen.text).toContain(words);
  await expect(page.locator(".paper .wiring-figure")).toHaveCount(1);
  isA4((await pdfOf(page, "report-wiring")).boxes);

  await button(page, "Clear wires").click();
  await print(page);
  const after = await onReport(page);
  expect(after.text).toContain("has not been checked since it was last changed");
  expect(after.text).not.toContain("Correct:");
});

test("T: a logic report has the drawing and the states", async ({ page }) => {
  await watchPrint(page);
  await page.goto("/#/labs/digital/V-2/experiment");
  await expect(page.locator(".pad .djs-holder svg")).toBeVisible();
  await print(page);
  const seen = await onReport(page);
  for (const words of ["NAND gate and inverters", "Name:", "Date:", "Input switch", "Output"]) expect(seen.text).toContain(words);
  expect(seen.drawings).toBeGreaterThan(0); // seen as paper lays it out
  await expect(page.locator(".paper .logic-picture svg")).toHaveCount(1);
  isA4((await pdfOf(page, "report-logic")).boxes);
});

test("T: a communications report has the plots only of the settings that made them", async ({ page }) => {
  await watchPrint(page);
  await page.goto("/#/labs/comms/comms-bpsk/experiment");
  await page.getByLabel("Bits per point").fill("2000");
  await button(page, "Run").click();
  await expect(page.locator("#panel-readings tbody tr").first()).toBeVisible();
  await print(page);
  const seen = await onReport(page);
  for (const words of ["BPSK bit error rate", "Name:", "Bits per point", "Simulated BER"]) expect(seen.text).toContain(words);
  expect(seen.drawings).toBe(2);
  isA4((await pdfOf(page, "report-comms")).boxes);

  await page.getByRole("textbox", { name: "Random seed" }).fill("9");
  await print(page);
  const after = await onReport(page);
  expect(after.text).toContain("changed since the last run");
  expect(after.drawings).toBe(0);
});
