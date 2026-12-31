// H: the component and equipment pages, their panels, tasks and animations.
import { button, run } from "./support/bench";
import { expect, test } from "./support/test";
import type { Locator, Page } from "@playwright/test";

const COMPONENTS = ["resistor", "potentiometer", "capacitor", "inductor", "transformer", "diode", "zener", "led", "transistor",
  "op-amp", "timer-555", "nand-gate", "d-flip-flop", "one-shot", "counter", "lamp", "switch", "loudspeaker"];
const EQUIPMENT = ["breadboard", "power-supply", "decade-box", "function-generator", "multimeter", "galvanometer",
  "ammeter-voltmeter", "oscilloscope"];
/** These have a circuit to try. */
const TRIED = ["resistor", "capacitor", "inductor", "diode", "zener", "transistor", "op-amp"];

test("H: the overview lists every page, and no other", async ({ page }) => {
  await page.goto("/#/components");
  const listed = await page.locator(".tiles a").evaluateAll((all) => all.map((a) => a.getAttribute("href")!.replace("#/components/", "")));
  expect(listed.sort()).toEqual([...COMPONENTS, ...EQUIPMENT].sort());
});

for (const id of [...COMPONENTS, ...EQUIPMENT])
  test(`H: the ${id} page`, async ({ page, watch }) => {
    // The counter has no photo yet: our own drawing stands in for it.
    if (id === "counter") watch.refused(404, "/photos/counter.jpg");
    await page.goto(`/#/components/${id}`);
    await expect(page.locator(".part-page h1")).toBeVisible();
    await expect(page.locator(".part-page .text h2").first()).toBeVisible();
    await expect(page.getByText(/^Loading/)).toHaveCount(0);
    await expect(page.locator(".photo img, .photo svg, .photo p").first()).toBeVisible();
    for (const link of await page.locator(".used a").all()) expect(await link.getAttribute("href")).toMatch(/^#\/labs\//);
    if (EQUIPMENT.includes(id)) {
      await expect(page.locator(".tryit .tasks li")).toHaveCount(3);
      await expect(page.locator(".how .film svg")).toBeVisible();
    }
    if (TRIED.includes(id)) {
      await page.getByRole("link", { name: "Try it on the bench" }).click();
      await expect(page.locator(".react-flow__node").first()).toBeVisible();
      expect((await run(page)).status()).toBe(200);
    }
  });

for (const id of EQUIPMENT)
  test(`H: the ${id} animation plays, pauses and steps`, async ({ page }) => {
    await page.goto(`/#/components/${id}`);
    const how = page.locator(".how");
    const words = how.locator(".stage-text");
    await expect(words).toContainText(/^1 of \d/);
    await how.getByRole("button", { name: "Pause" }).click();
    const film = () => how.locator(".film").innerHTML();
    const still = await film();
    await page.waitForTimeout(400);
    expect(await film()).toBe(still);
    await how.getByRole("button", { name: "Step" }).click();
    await expect(words).toContainText(/^2 of \d/);
    await how.getByRole("button", { name: "2×" }).click();
    await how.getByRole("button", { name: "Play" }).click();
    const before = await film();
    await expect.poll(film).not.toBe(before);
  });

/** Turns a knob with the arrow keys until it reads `value`. */
async function knob(scope: Page | Locator, name: string, value: number) {
  const slider = scope.getByRole("slider", { name, exact: true });
  await slider.focus();
  for (let i = 0; i < 400; i++) {
    const now = Number(await slider.getAttribute("aria-valuenow"));
    if (Math.abs(now - value) < 1e-9) return;
    await slider.press(Math.abs(now - value) > 10 ? (now < value ? "PageUp" : "PageDown") : now < value ? "ArrowUp" : "ArrowDown");
  }
  await expect(slider).toHaveAttribute("aria-valuenow", String(value));
}
const choose = (page: Page, group: string, name: string) =>
  page.locator(".tryit").getByRole("group", { name: group, exact: true }).getByRole("button", { name, exact: true }).click();
const done = (page: Page, task: number) => expect(page.locator(".tryit .tasks li").nth(task)).toHaveClass("done");

const TASKS: Record<string, (page: Page) => Promise<void>> = {
  breadboard: async (page) => {
    await page.locator('.tryit [data-hole="b8"]').click();
    await done(page, 0);
    await button(page, "Clear the board").click();
  },
  "power-supply": async (page) => {
    await choose(page, "Connected to the terminals", "1 kΩ");
    await knob(page, "Voltage", 5);
    await knob(page, "Current limit", 0.05);
    await choose(page, "Output", "On");
    await done(page, 0);
  },
  "decade-box": async (page) => {
    for (const [dial, to] of [["× 1000", 0], ["× 100", 2], ["× 10", 3], ["× 1", 5]] as const) {
      // Never through all zeros, which is a short circuit.
      if (dial === "× 1000") await knob(page, "× 100", 2);
      await knob(page, dial, to);
    }
    await done(page, 0);
  },
  "function-generator": async (page) => {
    await knob(page, "Amplitude", 2);
    await knob(page, "Dial", 10);
    await done(page, 0);
  },
  multimeter: async (page) => {
    const dial = page.getByRole("slider", { name: "Dial" });
    for (let i = 0; i < 7 && (await dial.getAttribute("aria-valuetext")) !== "V DC"; i++) await dial.press("ArrowRight");
    for (let i = 0; i < 7 && (await dial.getAttribute("aria-valuetext")) !== "V DC"; i++) await dial.press("ArrowLeft");
    await expect(dial).toHaveAttribute("aria-valuetext", "V DC");
    const lead = (name: string) => page.locator(".lead-row", { hasText: name }).getByRole("combobox", { name: "touching" });
    await lead("Red lead").selectOption("C");
    await lead("Black lead").selectOption("G");
    await done(page, 0);
  },
  galvanometer: async (page) => {
    await knob(page, "× 100", 2);
    await knob(page, "× 10", 3);
    await knob(page, "× 1", 7);
    await done(page, 0);
  },
  "ammeter-voltmeter": async (page) => {
    const meter = page.getByRole("group", { name: /ammeter/i }).first();
    await meter.locator("select").selectOption("loop");
    await meter.getByRole("button", { name: "5 mA", exact: true }).click();
    await meter.getByRole("textbox").fill("3.1");
    await done(page, 0);
  },
  oscilloscope: async (page) => {
    await choose(page, "Trigger slope", "Falling");
    await knob(page, "Trigger level", 0.5);
    await done(page, 1);
  },
};

for (const [id, work] of Object.entries(TASKS))
  test(`H: the ${id} panel takes a task to done`, async ({ page }) => {
    await page.goto(`/#/components/${id}`);
    await expect(page.locator(".tryit .tasks li.done")).toHaveCount(0);
    await work(page);
  });

test("H: the knobs turn by dragging, and the breadboard works by keyboard", async ({ page }) => {
  await page.goto("/#/components/power-supply");
  const voltage = page.getByRole("slider", { name: "Voltage" });
  await voltage.scrollIntoViewIfNeeded();
  const box = (await voltage.boundingBox())!;
  const before = await voltage.getAttribute("aria-valuenow");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 - 40, { steps: 5 });
  await page.mouse.up();
  await expect(voltage).not.toHaveAttribute("aria-valuenow", before!);

  await page.goto("/#/components/breadboard");
  const board = page.getByRole("application");
  await board.focus();
  const at = await board.getAttribute("aria-label");
  await board.press("ArrowRight");
  await expect(board).not.toHaveAttribute("aria-label", at!);
});
