// H: the component and equipment pages, their panels, tasks and animations.
import { run } from "./support/bench";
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

/** Turns a knob that clicks through a list until it shows `text`. */
async function notch(page: Page, name: string, text: string | RegExp) {
  const slider = page.getByRole("slider", { name, exact: true });
  await slider.press("Home");
  const matches = async () => {
    const shown = (await slider.getAttribute("aria-valuetext"))!;
    return typeof text === "string" ? shown === text : text.test(shown);
  };
  for (let i = 0; i < 60 && !(await matches()); i++) await slider.press("ArrowUp");
  await expect(slider).toHaveAttribute("aria-valuetext", text);
}
async function ohms(page: Page, value: number) {
  const digits = String(value).padStart(4, "0");
  // The hundreds first, so that the box is never all zeros: a short circuit.
  for (const [dial, at] of [["× 100", 1], ["× 1000", 0], ["× 10", 2], ["× 1", 3]] as const) await knob(page, dial, Number(digits[at]));
}
const press = (page: Page, name: string) => page.locator(".tryit").getByRole("button", { name, exact: true }).click();

/** All three tasks of each instrument, worked on its panel. */
const TASKS: Record<string, (page: Page) => Promise<void>> = {
  breadboard: async (page) => {
    const hole = (at: string) => page.locator(`.tryit [data-hole="${at}"]`).click();
    await hole("b8");
    await done(page, 0);
    await choose(page, "Tool", "Jumper");
    await hole("P5");
    await hole("a5");
    await done(page, 1);
    await choose(page, "Tool", "Resistor");
    await hole("P10");
    await hole("a10");
    await choose(page, "Tool", "LED");
    await hole("b10");
    await hole("b12");
    await choose(page, "Tool", "Jumper");
    await hole("c12");
    await hole("N12");
    await press(page, "Check the circuit");
    await done(page, 2);
  },
  "power-supply": async (page) => {
    await choose(page, "Connected to the terminals", "1 kΩ");
    await knob(page, "Voltage", 5);
    await knob(page, "Current limit", 0.05);
    await choose(page, "Output", "On");
    await done(page, 0);
    await knob(page, "Voltage", 10);
    await choose(page, "Connected to the terminals", "100 Ω");
    await done(page, 1);
    await choose(page, "Connected to the terminals", "Short");
    await knob(page, "Current limit", 0.2);
    await done(page, 2);
  },
  "decade-box": async (page) => {
    await ohms(page, 235);
    await done(page, 0);
    await ohms(page, 500); // 10 V / 20 mA
    await done(page, 1);
    await choose(page, "In the circuit", "Unknown resistor");
    await choose(page, "In the circuit", "Decade box");
    await ohms(page, 680);
    await done(page, 2);
  },
  "function-generator": async (page) => {
    await knob(page, "Amplitude", 2);
    await knob(page, "Dial", 10);
    await done(page, 0);
    await choose(page, "Connected to the 50 Ω output", "50 Ω");
    await knob(page, "Amplitude", 10);
    await done(page, 1);
    await choose(page, "Connected to the 50 Ω output", "Open");
    await choose(page, "Shape", "Square");
    await choose(page, "Range", "×1k");
    await knob(page, "Amplitude", 5);
    await knob(page, "Offset", 2.5);
    await done(page, 2);
  },
  multimeter: async (page) => {
    const dial = page.getByRole("slider", { name: "Dial" });
    const turn = async (to: string) => {
      for (const arrow of ["ArrowRight", "ArrowLeft"])
        for (let i = 0; i < 7 && (await dial.getAttribute("aria-valuetext")) !== to; i++) await dial.press(arrow);
      await expect(dial).toHaveAttribute("aria-valuetext", to);
    };
    const row = (lead: string) => page.locator(".lead-row", { hasText: lead });
    const touch = (lead: string, spot: string) => row(lead).getByRole("combobox", { name: "touching" }).selectOption(spot);
    await turn("V DC");
    await touch("Red lead", "C");
    await touch("Black lead", "G");
    await done(page, 0);
    await turn("Ω");
    await choose(page, "Board power", "Off");
    await touch("Red lead", "B");
    await touch("Black lead", "C");
    await done(page, 1);
    // The probes are lifted before the meter is set for current.
    await touch("Red lead", "");
    await touch("Black lead", "");
    await turn("mA");
    await row("Red lead").getByRole("combobox", { name: "plugged into" }).selectOption("ma");
    await choose(page, "Link", "Out");
    await choose(page, "Board power", "On");
    await touch("Red lead", "P");
    await touch("Black lead", "B");
    await done(page, 2);
  },
  galvanometer: async (page) => {
    await ohms(page, 237);
    await done(page, 0);
    await choose(page, "Protection resistor", "Out");
    await done(page, 1);
    await choose(page, "Protection resistor", "In");
    await choose(page, "R4", "Unknown 2");
    await ohms(page, 512);
    await choose(page, "Protection resistor", "Out");
    await done(page, 2);
  },
  "ammeter-voltmeter": async (page) => {
    const meter = (name: RegExp) => page.locator(".tryit .meter-half").filter({ has: page.getByRole("heading", { name }) });
    const [ammeter, voltmeter] = [meter(/^Ammeter/), meter(/^Voltmeter/)];
    await ammeter.locator("select").selectOption("loop");
    await ammeter.getByRole("button", { name: "5 mA", exact: true }).click();
    await ammeter.getByRole("textbox").fill("3.1");
    await done(page, 0);
    await voltmeter.locator("select").selectOption("r2");
    await voltmeter.getByRole("button", { name: "10 V", exact: true }).click();
    await voltmeter.getByRole("textbox").fill("6.8");
    await done(page, 1);
    await press(page, "Set up a reversed meter");
    await ammeter.getByRole("button", { name: "Swap the leads" }).click();
    await done(page, 2);
  },
  oscilloscope: async (page) => {
    await notch(page, "Volts/div", "500 mV");
    await notch(page, "Time/div", "200 µs");
    await done(page, 0);
    await choose(page, "Trigger slope", "Falling");
    await knob(page, "Trigger level", 0.5);
    await done(page, 1);
    await choose(page, "Display", "X-Y");
    await notch(page, "Y frequency", /2/);
    await knob(page, "Y phase", 0);
    await done(page, 2);
  },
};

for (const [id, work] of Object.entries(TASKS))
  test(`H: all three tasks on the ${id} panel can be done`, async ({ page }) => {
    await page.goto(`/#/components/${id}`);
    await expect(page.locator(".tryit .tasks li.done")).toHaveCount(0);
    await work(page);
    await expect(page.locator(".tryit .tasks li.done")).toHaveCount(3);
    await expect(page.locator(".tryit .fault")).toHaveCount(0);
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
