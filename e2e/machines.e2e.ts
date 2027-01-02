// M: the electrical machines lab, whose figures are calculated in the browser.
import type { Page } from "@playwright/test";
import { button, tab } from "./support/bench";
import { isA4, onReport, pdfOf, print, watchPrint } from "./support/print";
import { expect, test } from "./support/test";

const NOTE = "Calculated model of a typical machine. These are not measurements.";

const open = (page: Page, n: number) => page.goto(`/#/labs/machines/machines-${n}/experiment`);
const meter = (page: Page, id: string) => page.locator(`[data-meter="${id}"] output`);
/** Type into a bench's number box, which takes effect on Enter. */
async function set(page: Page, label: string, value: string) {
  const box = page.getByRole("textbox", { name: label, exact: true });
  await box.fill(value);
  await box.press("Enter");
}
/** Answer one of "Your results" and press its Check. */
async function answer(page: Page, label: string, value: string, choose = false) {
  await tab(page, "Your results");
  const item = page.locator(".m-results li").filter({ has: page.getByText(label, { exact: true }) });
  const field = item.locator('[id^="answer-"]');
  if (choose) await field.selectOption(value);
  else await field.fill(value);
  await item.getByRole("button", { name: "Check", exact: true }).click();
  return item.locator(".m-mark");
}
const sideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("M: each of the eleven experiments opens, says what it is, and reads nothing with the power off", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/#/labs/machines");
  await expect(page.locator(".rows li")).toHaveCount(11);
  for (let n = 1; n <= 11; n++) {
    await open(page, n);
    await expect(page.locator(".m-model"), `machines-${n}`).toHaveText(NOTE);
    await expect(page.getByText("Nameplate (assumed typical values)")).toBeVisible();
    await expect(page.locator(".m-schematic svg").first()).toBeVisible();
    for (const value of await page.locator(".m-meters output").allTextContents()) expect(Number.parseFloat(value), `machines-${n}`).toBe(0);
    await expect(button(page, "Record reading")).toBeDisabled();
    expect(await sideways(page), `machines-${n}`).toBe(0);
    // Live, it still keeps to the page.
    await button(page, "Switch on").click();
    expect(await sideways(page), `machines-${n}, on`).toBe(0);
  }
});

test("M: the meters and supplies are in sight with the diagram, or above it on a narrow screen", async ({ page }) => {
  test.setTimeout(180_000);
  const wide = page.viewportSize()!.width >= 1100;
  for (let n = 1; n <= 11; n++) {
    await open(page, n);
    await expect(page.locator(".m-meters")).toBeVisible();
    await expect(page.locator(".m-nameplate").filter({ hasText: "Nameplate (assumed typical values)" }), `machines-${n}`).not.toHaveAttribute("open");
    const tests = page.locator(".toolbar").getByRole("combobox", { name: "Test", exact: true });
    // Experiments with one test have no "Test" selector.
    const parts = (await tests.count()) ? await tests.locator("option").evaluateAll((all) => all.map((o) => (o as HTMLOptionElement).value)) : [""];
    for (const part of parts) {
      if (part) await tests.selectOption(part);
      for (const power of ["off", "on"]) {
        if (power === "on") await button(page, "Switch on").click();
        const where = `machines-${n} ${part}, power ${power}`;
        // Measured from the top of the page, as it is first seen.
        await page.evaluate(() => window.scrollTo(0, 0));
        if (wide) {
          await expect(page.locator(".m-meters"), where).toBeInViewport({ ratio: 1 });
          const slider = page.locator(".m-knob input[type=range]").first();
          if (await slider.count()) await expect(slider, where).toBeInViewport({ ratio: 1 });
        } else {
          const diagram = (await page.locator(".mbench .m-schematic").first().boundingBox())!.y;
          for (const above of await page.locator(".m-meters, .m-controls").all()) {
            const box = (await above.boundingBox())!;
            expect(box.y + box.height, where).toBeLessThanOrEqual(diagram);
          }
        }
        expect(await sideways(page), where).toBe(0);
      }
      await button(page, "Switch off").click();
    }
  }
});

test("M: a transformer's load test, recorded and checked, and its report printed", async ({ page }) => {
  await watchPrint(page);
  await open(page, 1);
  await page.getByRole("combobox", { name: "Test" }).selectOption("load");
  await button(page, "Switch on").click();
  await expect(page.getByRole("combobox", { name: "Load" })).toBeDisabled();
  await set(page, "Variac (high-voltage supply)", "220");
  for (const amps of ["0", "9.09"]) {
    await set(page, "Load, as the secondary current it draws at rated voltage", amps);
    await button(page, "Record reading").click();
  }
  await expect(meter(page, "v2")).toHaveText("105.84 V");
  await expect(page.locator("#panel-readings tbody tr")).toHaveCount(2);
  await expect(page.locator("#panel-readings .m-points svg")).toHaveCount(2);
  expect(await sideways(page)).toBe(0);
  await expect(await answer(page, "Efficiency at the chosen reading (%)", "50")).toContainText("Not yet");
  await expect(await answer(page, "Efficiency at the chosen reading (%)", "94.6")).toContainText("Correct");

  await print(page);
  const seen = await onReport(page);
  for (const words of ["Single-phase transformer tests", "Name:", "Date:", NOTE, "Nameplate (assumed typical values)", "105.84", "Correct"]) {
    expect(seen.text).toContain(words);
  }
  expect(seen.drawings).toBeGreaterThanOrEqual(3); // the diagram and two graphs
  isA4((await pdfOf(page, "report-machines")).boxes);
});

test("M: an induction motor is started two ways and the currents compared", async ({ page }) => {
  await open(page, 7);
  await button(page, "Switch on").click();
  await expect(meter(page, "motor")).toHaveText("25.72 A");
  await button(page, "Record reading").click();
  await button(page, "Switch off").click();
  // The table keeps its rows: each says its method.
  await page.getByRole("combobox", { name: "Starting method" }).selectOption("stardelta");
  await button(page, "Switch on").click();
  await expect(meter(page, "motor")).toHaveText("8.57 A");
  await button(page, "Switch at Y (star)").click();
  await button(page, "Record reading").click();
  await expect(page.locator("#panel-readings tbody tr")).toHaveCount(2);
  await expect(await answer(page, "Supply current of the chosen reading, as a fraction of direct on line", "0.333")).toContainText("Correct");
  expect(await sideways(page)).toBe(0);
});

test("M: a DC motor is loaded, its speed regulation checked, and an overload trips it", async ({ page }) => {
  await open(page, 11);
  await page.getByRole("combobox", { name: "Test" }).selectOption("load");
  await button(page, "Switch on").click();
  await button(page, "Record reading").click();
  await set(page, "Armature current, set by loading the coupled generator", "9");
  await expect(meter(page, "speed")).toHaveText("1451.4 rpm");
  await button(page, "Record reading").click();
  const speeds = await page.locator("#panel-readings tbody tr td:nth-child(3)").allTextContents();
  const [idle, full] = speeds.map(Number);
  await expect(await answer(page, "Speed regulation at the chosen reading, against your no-load reading (%)",
    ((100 * (idle - full)) / full).toFixed(2))).toContainText("Correct");
  await set(page, "Armature current, set by loading the coupled generator", "11.5");
  await expect(page.locator(".m-fault")).toContainText("more than 125 %");
  await expect(meter(page, "speed")).toHaveText("0.0 rpm");
  await expect(page.locator(".m-fault").getByRole("link", { name: "Help" })).toHaveAttribute("href", "#/help/machine-overcurrent");
  expect(await sideways(page)).toBe(0);
});
