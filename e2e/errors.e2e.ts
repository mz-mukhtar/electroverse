// F: every error code the pages can give, its words and its help page.
import { readFileSync } from "node:fs";
import {
  boardOf, button, connect, createProject, deselect, link, part, saveState, tab,
} from "./support/bench";
import { BASE, ROOT } from "./support/stack";
import { expect, signUp, test } from "./support/test";
import type { Page } from "@playwright/test";

interface Entry { code: string; title: string }
const ERRORS: Entry[] = JSON.parse(readFileSync(`${ROOT}/src/core/errors.json`, "utf8"));
/** Words no student should meet. */
const JARGON = /pydantic|Input should|String should|regex|pattern|Traceback|ngspice|vector|netlist|undefined|\[object|Value error|NaN/i;

/** The message says it plainly, and its link opens the page for this code. */
async function checkHelp(page: Page, within: ReturnType<Page["locator"]>, code: string) {
  const entry = ERRORS.find((e) => e.code === code)!;
  await expect(within).toBeVisible();
  const words = await within.innerText();
  expect(words.replace(/\s+/g, " "), code).not.toMatch(JARGON);
  const help = within.locator(`a[href="#/help/${code}"]`).first();
  const opened = page.context().waitForEvent("page");
  await help.click();
  const tabbed = await opened;
  await expect(tabbed.getByRole("heading", { level: 1 })).toHaveText(entry.title);
  for (const heading of ["Cause", "How to fix it", "Example"]) await expect(tabbed.getByRole("heading", { name: heading })).toBeVisible();
  await tabbed.close();
}

// ---- The simulator's codes, through Run ----

const V = (volts: number, id = "V1", x = 40, y = 100) => part(id, "vsource", x, y, { value: volts });
const R = (ohms: number, id = "R1", x = 200, y = 40) => part(id, "resistor", x, y, { value: ohms });
const GND = part("GND1", "ground", 40, 280);
const LOOP = [link("V1.+", "R1.a"), link("R1.b", "V1.-"), link("V1.-", "GND1.gnd")];
const GATE = part("U1", "nand", 200, 100, { model: "SN7400" });
const RING = [link("U1.out", "U1.a"), link("U1.a", "U1.b"), link("U1.out", "R1.a"), link("R1.b", "GND1.gnd")];
const tran = (stop: number, step: number) => ({ type: "tran", stop, step });
const sweep = (source: string) => ({ type: "ac", source, start: 10, stop: 1000, points: 11, scale: "log" });

const SIMULATOR: Record<string, { board: object; status: number }> = {
  "nothing-to-simulate": { status: 422, board: boardOf([]) },
  "unconnected": { status: 422, board: boardOf([V(5), R(1000), GND], LOOP.slice(1)) },
  "no-ground": { status: 422, board: boardOf([V(5), R(1000)], LOOP.slice(0, 2)) },
  "short-circuit": { status: 422, board: boardOf([V(5), R(1000), V(9, "V2", 320, 100), GND],
    [...LOOP, link("V2.+", "V1.+"), link("V2.-", "V1.-")]) },
  "floating": { status: 422, board: boardOf([V(5), R(1000), GND, V(5, "V2", 320, 100), R(100, "R2", 440, 40)],
    [...LOOP, link("V2.+", "R2.a"), link("R2.b", "V2.-")]) },
  "sweep-no-source": { status: 422, board: boardOf([V(5), R(1000), GND], LOOP, sweep("")) },
  "too-large": { status: 422, board: boardOf([V(5), R(1000), GND], LOOP, tran(1, 1e-6)) },
  "invalid-setting": { status: 422, board: boardOf([V(5), R(0), GND], LOOP) },
  "cannot-solve": { status: 422, board: boardOf([GATE, R(1e6), GND], RING, tran(0.01, 1e-5)) },
  "timeout": { status: 504, board: boardOf([GATE, R(1e6), GND], RING) },
};

async function onOpenLab(page: Page, board: object) {
  await page.goto("/#/open");
  await page.evaluate((b) => sessionStorage.setItem("electroverse.open", JSON.stringify(b)), board);
  await page.reload();
}

for (const [code, { board, status }] of Object.entries(SIMULATOR)) {
  test(`F: ${code}, from a run`, async ({ page, watch }) => {
    watch.refused(status, "/api/simulate");
    await onOpenLab(page, board);
    await button(page, "Run circuit").click();
    const alert = page.locator(".canvas [role=alert]");
    await expect(alert).toContainText(ERRORS.find((e) => e.code === code)!.title, { timeout: 30_000 });
    await checkHelp(page, alert, code);
    await expect(button(page, "Run circuit")).toBeEnabled();
  });
}

test("F: busy, from a run while the simulator is taken", async ({ page, watch }) => {
  watch.refused(503, "/api/simulate");
  await onOpenLab(page, boardOf([V(5), R(1000), GND], LOOP));
  // Two runs that last until they are stopped hold both of its places.
  const stuck = SIMULATOR.timeout.board as ReturnType<typeof boardOf>;
  const body = { parts: stuck.parts.map((p: any) => p.part), wires: stuck.wires, analysis: stuck.analysis };
  const others = [1, 2].map(() => fetch(`${BASE}/api/simulate`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }));
  await page.waitForTimeout(1500);
  await button(page, "Run circuit").click();
  const alert = page.locator(".canvas [role=alert]");
  await expect(alert).toContainText("The simulator is busy", { timeout: 20_000 });
  await checkHelp(page, alert, "busy");
  expect((await Promise.all(others)).map((r) => r.status)).toEqual([504, 504]);
});

// ---- The open lab's checks ----

const CHECKS: Record<string, object> = {
  "no-ground": boardOf([V(5), R(1000)], LOOP.slice(0, 2)),
  "unconnected": boardOf([V(5), R(1000), GND], LOOP.slice(1)),
  "shorted-source": boardOf([V(5), R(1000), GND], [...LOOP, link("V1.+", "V1.-")]),
  "ammeter-parallel": boardOf([V(5), R(1000), GND, part("A1", "ammeter", 340, 40)], [...LOOP, link("A1.+", "R1.a"), link("A1.-", "R1.b")]),
  "voltmeter-series": boardOf([V(5), R(1000), GND, part("VM1", "voltmeter", 340, 40)],
    [link("V1.+", "VM1.+"), link("VM1.-", "R1.a"), link("R1.b", "V1.-"), link("V1.-", "GND1.gnd")]),
  "opamp-supply": boardOf([part("U1", "opamp", 200, 100, { model: "LM741" }), V(1), GND],
    [link("V1.+", "U1.+"), link("U1.out", "U1.-"), link("V1.-", "GND1.gnd")]),
  "sweep-no-source": boardOf([R(1000), GND], [link("R1.a", "R1.b"), link("R1.a", "GND1.gnd")], sweep("")),
};

for (const [code, board] of Object.entries(CHECKS)) {
  test(`F: ${code}, from Check circuit`, async ({ page }) => {
    await onOpenLab(page, board);
    await button(page, "Check circuit").click();
    const item = page.locator(".report li").filter({ has: page.locator(`a[href="#/help/${code}"]`) }).first();
    await checkHelp(page, item, code);
    await expect(button(page, "Run circuit")).toBeEnabled(); // a warning stops nothing
  });
}

// ---- The guided experiments' checks ----

type Wire = { from: { part: string; terminal: string }; to: { part: string; terminal: string } };
const setupOf = (file: string, id: string) =>
  JSON.parse(readFileSync(`${ROOT}/src/labs/${file}.json`, "utf8")).setups.find((s: { id: string }) => s.id === id);
const pinsOf = (wires: Wire[]) => wires.map((w) => [`${w.from.part}.${w.from.terminal}`, `${w.to.part}.${w.to.terminal}`]);

async function build(page: Page, phone: boolean, wires: string[][]) {
  // Placing them all from the tray puts each where the drawing has it.
  const tray = page.locator(".tray button");
  while (await tray.count()) await tray.first().click();
  await deselect(page);
  for (const [a, b] of wires) {
    await connect(page, a, b, phone);
    if (phone) await deselect(page);
  }
}

const divider = pinsOf(setupOf("divider/voltage-divider", "divider").circuit.wires);
const GUIDED: Record<string, string[][] | null> = {
  "part-missing": null, // nothing on the board at all
  "no-ground": null,
  "unconnected": divider.slice(1),
  "shorted-source": [...divider, ["V1.+", "V1.-"]],
  "wrong-way-round": divider.map(([a, b]) => [a, b].map((pin) => (pin === "V1.+" ? "V1.-" : pin === "V1.-" ? "V1.+" : pin))),
  // Every terminal is wired, but R1 and R2 do not meet.
  "missing-wire": [["V1.+", "R1.a"], ["R2.b", "V1.-"], ["V1.-", "GND.gnd"], ["R1.b", "V1.+"], ["R2.a", "V1.-"]],
  "extra-wire": [...divider, ["R1.a", "R2.a"]],
  "ground-wrong-place": [...divider.filter(([, b]) => b !== "GND.gnd"), ["R1.b", "GND.gnd"]],
};

for (const [code, wires] of Object.entries(GUIDED)) {
  test(`F: ${code}, from Check my circuit`, async ({ page, phone }) => {
    await page.goto("/#/labs/divider/voltage-divider/experiment");
    if (wires) await build(page, phone, wires);
    await button(page, "Check my circuit").click();
    const item = page.locator(".report li").filter({ has: page.locator(`a[href="#/help/${code}"]`) }).first();
    await expect(item).toContainText("Why it matters:");
    await expect(item).toContainText("How to fix it:");
    await checkHelp(page, item, code);
  });
}

test("F: sweep-wrong-source, from Check my circuit", async ({ page, phone }) => {
  // The output-resistance circuit has two like sources, and the sweep drives VT.
  const wires = pinsOf(setupOf("lab2/h-parameters", "ro").circuit.wires)
    .map((pair) => pair.map((pin) => pin.replace(/^V(S|T)\./, (_, x) => `V${x === "S" ? "T" : "S"}.`)));
  await page.goto("/#/labs/lab2/lab2-6/experiment");
  await page.locator("select.circuits").selectOption({ index: 3 });
  await build(page, phone, wires);
  await button(page, "Check my circuit").click();
  const item = page.locator(".report li").first();
  await expect(item).toContainText("where");
  await checkHelp(page, item, "sweep-wrong-source");
});

test("F: every code has been reached", () => {
  const reached = new Set([...Object.keys(SIMULATOR), "busy", ...Object.keys(CHECKS), ...Object.keys(GUIDED), "sweep-wrong-source"]);
  // The machines bench is computed in the page: tests/machines*.test.ts reach its codes.
  const machines = ["machine-overcurrent", "machine-start-current", "machine-overspeed", "supply-not-zero", "live-rewiring",
    "switches-open", "parallel-polarity", "parallel-phase-shift", "motor-not-identified"];
  expect(ERRORS.map((e) => e.code).filter((c) => !reached.has(c) && !machines.includes(c))).toEqual([]);
  expect(ERRORS).toHaveLength(30);
});

test("F: the list of help pages opens each", async ({ page }) => {
  await page.goto("/#/help");
  await expect(page.locator(".rows li")).toHaveCount(ERRORS.length);
  for (const { code, title } of ERRORS) {
    await page.locator(`.rows a[href="#/help/${code}"]`).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await page.getByRole("link", { name: "← All help pages" }).click();
  }
});

test("F: a failed compare names its help page", async ({ page, watch }) => {
  watch.refused(422, "/api/simulate");
  await signUp(page);
  const { id } = await createProject(page, "Broken", boardOf([V(5), R(1000)], LOOP.slice(0, 2)));
  await page.goto(`/#/projects/${id}`);
  await expect(saveState(page)).toHaveText("Saved");
  await tab(page, "Versions");
  for (const name of ["one", "two"]) {
    await page.locator(".save-version").getByLabel("Name").fill(name);
    await button(page, "Save version").click();
    await expect(page.locator(".version-list")).toContainText(name);
  }
  const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Compare" }) });
  await form.getByRole("button", { name: "Compare" }).click();
  await expect(page.locator(".compared")).toContainText("could not be simulated");
  await checkHelp(page, page.locator(".compared p.error").first(), "no-ground");
});
