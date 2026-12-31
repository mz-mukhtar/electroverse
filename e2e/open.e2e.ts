// A: the open lab.
import { boardOf, button, connect, deselect, drag, field, link, node, palette, part, run, scratch, setValue, tab, wires } from "./support/bench";
import { expect, test } from "./support/test";

const PARTS = ["Resistor", "Capacitor", "Inductor", "DC source", "Step source", "Sine source", "Square source", "Triangle source",
  "Ground", "Diode", "Zener", "Transistor", "Op-amp", "555 timer", "NAND gate", "74121 one-shot", "Voltmeter", "Ammeter"];

const ids = (page: import("@playwright/test").Page) =>
  page.locator(".react-flow__node").evaluateAll((all) => all.map((n) => n.getAttribute("data-id")));

test.beforeEach(async ({ page }) => {
  await page.goto("/#/open");
  await expect(page.getByRole("heading", { name: "Open lab" })).toBeVisible();
});

test("A: every part type can be added, and each lands on the visible board", async ({ page }) => {
  await expect(page.locator('[title^="Add: "]')).toHaveCount(PARTS.length);
  for (const name of PARTS) await palette(page, name);
  await expect(page.locator(".react-flow__node")).toHaveCount(PARTS.length);
  const pane = (await page.locator(".react-flow__pane").boundingBox())!;
  const outside = await page.locator(".react-flow__node").evaluateAll((all, pane) => all.flatMap((n) => {
    const box = n.getBoundingClientRect();
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    return x < pane.x || x > pane.x + pane.width || y < pane.y || y > pane.y + pane.height ? [n.getAttribute("data-id")] : [];
  }), pane);
  expect(outside, "parts placed where they cannot be seen").toEqual([]);
});

test("A: wires a divider by hand and reads it", async ({ page, phone }) => {
  for (const name of ["DC source", "Resistor", "Resistor", "Voltmeter", "Ground"]) await palette(page, name);
  await deselect(page);
  await setValue(page, "R2", "resistance", "3k");
  for (const [a, b] of [["V1.+", "R1.a"], ["R1.b", "R2.a"], ["R2.b", "V1.-"], ["V1.-", "GND1.gnd"], ["VM1.+", "R2.a"], ["VM1.-", "R2.b"]])
    await connect(page, a, b, phone);
  expect((await run(page)).status()).toBe(200);
  await expect(page.locator(".meters")).toContainText("3.75 V"); // 5 V × 3k / (1k + 3k)
});

test("A: one drag is one undo step", async ({ page, phone }) => {
  await palette(page, "Resistor");
  await deselect(page);
  const where = async () => (await scratch(page)).parts[0];
  const start = await where();
  await drag(page, node(page, "R1"), 90, 60, phone);
  await expect.poll(async () => (await where()).x).not.toBe(start.x);
  const moved = await where();
  await button(page, "Undo").click();
  await expect.poll(where).toEqual(start);
  await button(page, "Redo").click();
  await expect.poll(where).toEqual(moved);
});

test("A: rotates, deletes by button and by key, and undoes by button and keys", async ({ page, phone }) => {
  await palette(page, "Resistor");
  await palette(page, "Capacitor");
  await deselect(page);
  await connect(page, "R1.b", "C1.a", phone);
  await deselect(page);
  const whole = await scratch(page);

  await node(page, "R1").click();
  await button(page, "Rotate").click();
  await expect.poll(async () => (await scratch(page)).parts[0].rotate).toBe(90);
  await button(page, "Undo").click();
  await expect.poll(() => scratch(page)).toEqual(whole);

  await node(page, "R1").click();
  await page.locator(".editor").getByRole("button", { name: "Delete" }).click();
  await expect(node(page, "R1")).toHaveCount(0);
  await expect(wires(page)).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+z");
  await expect(node(page, "R1")).toHaveCount(1);
  await expect(wires(page)).toHaveCount(1);
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(node(page, "R1")).toHaveCount(0);
  await button(page, "Undo").click();
  await expect.poll(() => scratch(page)).toEqual(whole);

  await node(page, "C1").click();
  await page.keyboard.press("Delete");
  await expect(node(page, "C1")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+z");
  await expect.poll(() => scratch(page)).toEqual(whole);
  await node(page, "C1").click();
  await page.keyboard.press("Backspace");
  await expect(node(page, "C1")).toHaveCount(0);
});

test("A: typing a value is one step, and Ctrl+Z in the box is the box's own", async ({ page }) => {
  await palette(page, "Resistor");
  const box = field(page, "R1", "resistance");
  await box.press("ControlOrMeta+a");
  await box.pressSequentially("4700");
  await box.blur();
  await expect.poll(async () => (await scratch(page)).parts[0].part.value).toBe(4700);
  await button(page, "Undo").click();
  await expect.poll(async () => (await scratch(page)).parts[0].part.value).toBe(1000);
  await expect(field(page, "R1", "resistance")).toHaveValue("1000");
  await button(page, "Redo").click();
  await field(page, "R1", "resistance").press("ControlOrMeta+z");
  await expect(node(page, "R1")).toHaveCount(1); // the board did not step back
});

test("A: Clear, then Undo, brings everything back", async ({ page, phone }) => {
  await palette(page, "Resistor");
  await palette(page, "Ground");
  await deselect(page);
  await connect(page, "R1.a", "GND1.gnd", phone);
  const whole = await scratch(page);
  await button(page, "Clear").click();
  await expect(page.locator(".react-flow__node")).toHaveCount(0);
  await button(page, "Undo").click();
  await expect.poll(() => scratch(page)).toEqual(whole);
  await expect(wires(page)).toHaveCount(1);
});

/** Puts a prepared board in the open lab, as if it had been built earlier. */
async function load(page: import("@playwright/test").Page, board: object) {
  await page.evaluate((b) => sessionStorage.setItem("electroverse.open", JSON.stringify(b)), board);
  await page.reload();
  await expect(page.locator(".react-flow__node").first()).toBeVisible();
}

test("A: a transient run reads a sine and draws it", async ({ page }) => {
  await load(page, boardOf(
    [part("VS1", "sine", 40, 100, { value: 5, frequency: 1000 }), part("R1", "resistor", 200, 40, { value: 1000 }),
     part("VM1", "voltmeter", 340, 100), part("GND1", "ground", 40, 240)],
    [link("VS1.+", "R1.a"), link("R1.b", "VS1.-"), link("VS1.-", "GND1.gnd"), link("VM1.+", "R1.a"), link("VM1.-", "R1.b")]));
  await page.getByLabel("analysis").selectOption("tran");
  expect((await run(page)).status()).toBe(200);
  await tab(page, "Readings");
  await expect(page.locator(".meters")).toContainText(/rms 3\.53[56] V/); // 5 V peak: 3.536 V
  await expect(page.locator(".view:not(.away) svg").first()).toBeVisible();
  await expect(node(page, "VM1")).toBeVisible();
});

test("A: an AC sweep of an RC low-pass has the right response", async ({ page }) => {
  await load(page, boardOf(
    [part("VS1", "sine", 40, 100, { value: 1, frequency: 1000 }), part("R1", "resistor", 200, 40, { value: 1000 }),
     part("C1", "capacitor", 340, 100, { value: 1e-6 }), part("GND1", "ground", 40, 240)],
    [link("VS1.+", "R1.a"), link("R1.b", "C1.a"), link("C1.b", "VS1.-"), link("VS1.-", "GND1.gnd")]));
  await page.getByLabel("analysis").selectOption("ac");
  await expect(page.locator(".settings label", { hasText: /^source/ }).locator("select")).toHaveValue("VS1");
  const reply = await run(page);
  expect(reply.status()).toBe(200);
  const result = await reply.json();
  const out = result.nodes[result.pins["C1.a"]];
  for (const near of [10, 159.15, 10_000]) {
    const i = result.x.reduce((best: number, f: number, at: number) => (Math.abs(Math.log(f / near)) < Math.abs(Math.log(result.x[best] / near)) ? at : best), 0);
    const expected = 1 / Math.sqrt(1 + (2 * Math.PI * result.x[i] * 1000 * 1e-6) ** 2);
    expect(Math.hypot(out.re[i], out.im[i])).toBeCloseTo(expected, 3);
  }
  await expect(page.locator(".view:not(.away) svg").first()).toBeVisible();
});

test("A: the board survives a reload", async ({ page, phone }) => {
  await palette(page, "Resistor");
  await palette(page, "Diode");
  await deselect(page);
  await connect(page, "R1.b", "D1.a", phone);
  const kept = await scratch(page);
  await page.reload();
  await expect(page.locator(".react-flow__node")).toHaveCount(2);
  await expect(wires(page)).toHaveCount(1);
  expect(await scratch(page)).toEqual(kept);
  expect(await ids(page)).toEqual(["R1", "D1"]);
});
