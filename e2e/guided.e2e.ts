// G: every experiment runs, and one in each group is built by hand and checked.
import { readFileSync } from "node:fs";
import { button, clickWire, connect, deselect, run, tab, wires } from "./support/bench";
import { ROOT } from "./support/stack";
import { expect, test } from "./support/test";
import type { Page } from "@playwright/test";

/** Every experiment there is, and what kind of screen it has. The first test holds this to the pages. */
const EXPERIMENTS: Record<string, [string, "bench" | "wiring" | "logic" | "comms" | "machines"][]> = {
  lab1: [["lab1/lab1-1", "bench"], ["lab1/lab1-2", "bench"], ["lab1/lab1-3", "bench"], ["lab1/lab1-4", "bench"],
    ["lab1/lab1-5", "bench"], ["lab1/lab1-6", "bench"], ["lab1/lab1-7", "bench"], ["divider/voltage-divider", "bench"]],
  lab2: ["1", "2", "3", "4", "5", "6", "7"].map((n) => [`lab2/lab2-${n}`, "bench"]),
  lab3: ["1", "2", "3", "4", "5", "6"].map((n) => [`lab3/lab3-${n}`, "bench"]),
  digital: [["digital/V-1", "bench"], ["digital/V-2", "logic"], ["digital/V-2-schmitt", "bench"], ["digital/V-2-timer", "bench"],
    ["digital/V-2-one-shot", "bench"], ["digital/V-3", "bench"]],
  wiring: ["10", "11", "12", "13"].map((n) => [`wiring/wiring-${n}`, "wiring"]),
  comms: [["comms/comms-bpsk", "comms"]],
  machines: Array.from({ length: 11 }, (_, i) => [`machines/machines-${i + 1}`, "machines"]),
};

test("G: the labs list these experiments and no others", async ({ page }) => {
  await page.goto("/#/labs");
  await expect(page.locator(".labrow")).toHaveCount(Object.keys(EXPERIMENTS).length);
  for (const [group, list] of Object.entries(EXPERIMENTS)) {
    await page.goto(`/#/labs/${group}`);
    await expect(page.locator(".rows a")).toHaveCount(list.length);
    const found = await page.locator(".rows a").evaluateAll((all) => all.map((a) => a.getAttribute("href")!.replace("#/labs/", "")));
    expect(found.sort()).toEqual(list.map(([path]) => path).sort());
  }
});

/** The parts that do not lie wholly on the board as it is shown. */
const offBoard = (page: Page) => page.evaluate(() => {
  const board = document.querySelector(".react-flow__pane")!.getBoundingClientRect();
  return [...document.querySelectorAll(".react-flow__node")].filter((n) => {
    const b = n.getBoundingClientRect();
    return b.left < board.left - 1 || b.right > board.right + 1 || b.top < board.top - 1 || b.bottom > board.bottom + 1;
  }).map((n) => n.getAttribute("data-id"));
});

async function runEveryCircuit(page: Page, phone: boolean) {
  await button(page, "Show circuit").click();
  const chooser = page.locator("select.circuits");
  const count = await chooser.locator("option").count();
  for (let i = 0; i < count; i++) {
    await chooser.selectOption({ index: i });
    // Each circuit opens for building; show it.
    await button(page, "Show circuit").click();
    await expect(page.locator(".react-flow__node").first()).toBeVisible();
    const title = await chooser.locator("option").nth(i).innerText();
    if (phone) await expect.poll(() => offBoard(page), { message: `${title}: parts off the board` }).toEqual([]);
    const reply = await run(page);
    expect(reply.status(), `${title}: ${await reply.text().then((t) => t.slice(0, 200))}`).toBe(200);
    const result = await reply.json();
    await tab(page, "Readings");
    if (result.type === "op") {
      await expect(page.locator("#panel-readings dd", { hasText: "not run yet" })).toHaveCount(0);
      await expect(page.locator(".part .reading").first()).toBeVisible();
    } else await expect(page.locator(".stage .view:not(.away) svg").first()).toBeVisible();
    await expect(page.locator("#panel-readings")).toContainText(/Expected readings|This circuit has no calculated readings/);
    await expect(page.locator(".canvas [role=alert]")).toHaveCount(0);
  }
  return count;
}

for (const list of Object.values(EXPERIMENTS))
  for (const [path, kind] of list)
    test(`G: ${path} works`, async ({ page, phone }) => {
      test.setTimeout(180_000);
      await page.goto(`/#/labs/${path}`);
      await expect(page.locator("main.read h2").first()).toBeVisible(); // the manual
      await page.locator(".switch a", { hasText: "Experiment" }).click();

      if (kind === "bench") {
        await runEveryCircuit(page, phone);
        if (path === "digital/V-3") {
          await button(page, "Counter").click();
          await expect(page.getByRole("status").filter({ hasText: "Code" })).toContainText(/output -?[\d.]+ ?[mµ]?V/);
          await expect(page.getByRole("status").filter({ hasText: "Code" })).toContainText("voltage by the simulator");
        }
      } else if (kind === "logic") {
        const chooser = page.locator("select.circuits");
        for (let i = 0; i < (await chooser.locator("option").count()); i++) {
          await chooser.selectOption({ index: i });
          await tab(page, "Readings");
          await expect(page.locator("#panel-readings")).toContainText("after you first change an input");
          await page.locator(".djs-holder button:visible, .djs-holder input:visible").first().click();
          await expect(page.locator("#panel-readings table tbody tr").first()).toBeVisible();
        }
      } else if (kind === "wiring") {
        const solutions = page.locator(".toolbar button", { hasText: /^Show / });
        for (const name of await solutions.allInnerTexts()) {
          await button(page, name).click();
          await button(page, "Check my wiring").click();
          await expect(page.locator("#panel-readings"), name).toContainText(/correct/i);
          await expect(page.locator("#panel-readings"), name).not.toContainText(/not correct|wrong/i);
        }
      } else if (kind === "machines") {
        // What each bench reads is in machines.e2e.ts and the unit tests.
        await button(page, "Switch on").click();
        await expect(page.getByRole("button", { name: "Switch off" })).toBeVisible();
      } else {
        await button(page, "Run").click();
        await expect(page.locator("#panel-readings tbody tr").first()).toBeVisible();
      }
    });

// ---- Built by hand: one in each group ----

type Wire = { from: { part: string; terminal: string }; to: { part: string; terminal: string } };
const firstSetup = (file: string) => JSON.parse(readFileSync(`${ROOT}/src/labs/${file}.json`, "utf8")).setups[0];
const pins = (list: Wire[]) => list.map((w) => [`${w.from.part}.${w.from.terminal}`, `${w.to.part}.${w.to.terminal}`]);

for (const [path, file] of [
  ["lab1/lab1-1", "lab1/dc-measurements"], ["lab2/lab2-2", "lab2/diode-characteristics"],
  ["lab3/lab3-4", "lab3/op-amp"], ["digital/V-2-schmitt", "digital/schmitt"],
]) {
  test(`G: ${path} is built by hand and checked`, async ({ page, phone }) => {
    test.setTimeout(180_000);
    const wanted = pins(firstSetup(file).circuit.wires);
    await page.goto(`/#/labs/${path}/experiment`);
    const report = page.locator(".report");
    const check = () => button(page, "Check my circuit").click();

    await check(); // every part still in the tray
    await expect(report).toContainText("still in the tray");
    const tray = page.locator(".tray button");
    while (await tray.count()) await tray.first().click();
    await deselect(page);

    for (const [a, b] of wanted.slice(0, -1)) {
      await connect(page, a, b, phone);
      if (phone) await deselect(page);
    }
    await check(); // one wire short
    await expect(report.getByRole("status")).toContainText("Not right yet.");
    await expect(report.locator("li").first()).toContainText(/no wire|^Join|ground/i);

    const [a, b] = wanted[wanted.length - 1];
    await connect(page, a, b, phone);
    await deselect(page);
    await check();
    await expect(report.getByRole("status")).toContainText("Correct: every connection is right.");

    // A wire too many: across the first part's two ends.
    const first = firstSetup(file).circuit.parts.find((p: { type: string }) => p.type === "resistor").id;
    await connect(page, `${first}.a`, `${first}.b`, phone);
    await deselect(page);
    await check();
    await expect(report.getByRole("status")).toContainText("Not right yet.");
    await expect(report).toContainText(/should not be joined|shorted/);

    // Take it off again: click the wire the check points at, then Delete.
    await clickWire(page, page.locator(".react-flow__edge.wrong .react-flow__edge-interaction").first());
    await page.keyboard.press("Delete");
    await expect(wires(page)).toHaveCount(wanted.length);
    await check();
    await expect(report.getByRole("status")).toContainText("Correct");
    expect((await run(page)).status()).toBe(200);
    await tab(page, "Readings");
    await expect(page.locator("#panel-readings")).toContainText("Expected readings");
  });
}

test("G: wiring-10 is wired by hand and checked", async ({ page, phone }) => {
  await page.goto("/#/labs/wiring/wiring-10/experiment");
  const report = page.locator("#panel-readings");
  const check = () => button(page, "Check my wiring").click();
  await check(); // nothing wired
  await expect(report).not.toContainText(/^correct/i);
  const nothing = await report.innerText();
  const solution = [["S.L", "SW1.a"], ["SW1.b", "L.p"], ["L.q", "S.N"]];
  for (const [a, b] of solution.slice(0, 2)) await connect(page, a, b, phone);
  await check();
  const short = await report.innerText();
  await connect(page, ...(solution[2] as [string, string]), phone);
  await check();
  await expect(report).toContainText(/correct/i);
  const right = await report.innerText();
  await connect(page, "S.L", "L.p", phone); // the lamp is now always on
  await check();
  const extra = await report.innerText();
  expect(new Set([nothing, short, extra]).has(right), "a wrong wiring reads like the right one").toBe(false);
  await button(page, "Flip SW1").click();
});

test("G: the communications lab refuses bad settings and runs good ones", async ({ page }) => {
  await page.goto("/#/labs/comms/comms-bpsk/experiment");
  await page.getByLabel("Bits per point").fill("abc");
  await button(page, "Run").click();
  await expect(page.locator(".stage [role=alert]")).toBeVisible();
  await page.getByLabel("Bits per point").fill("2000");
  await button(page, "Run").click();
  await expect(page.locator("#panel-readings tbody tr").first()).toBeVisible();
  await button(page, "Constellation").click();
  await expect(page.locator(".stage .view:not(.away) svg").first()).toBeVisible();
});

test("G: a guided circuit is changed in the open lab", async ({ page }) => {
  await page.goto("/#/labs/lab1/lab1-1/experiment");
  await button(page, "Show circuit").click();
  const count = await wires(page).count();
  await button(page, "Change it in the open lab").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Open lab");
  await expect(wires(page)).toHaveCount(count);
  expect((await run(page)).status()).toBe(200);
  await page.locator(".react-flow__node").first().click();
  await page.locator(".editor").getByRole("button", { name: "Delete" }).click();
  await expect(wires(page)).not.toHaveCount(count);
  // The experiment is as it was, and asks before it replaces that board.
  await page.goto("/#/labs/lab1/lab1-1/experiment");
  await button(page, "Show circuit").click();
  await expect(wires(page)).toHaveCount(count);
  page.once("dialog", (d) => void d.dismiss());
  await button(page, "Change it in the open lab").click();
  await expect(page).toHaveURL(/lab1-1/);
  page.once("dialog", (d) => void d.accept());
  await button(page, "Change it in the open lab").click();
  await expect(page).toHaveURL(/#\/open$/);
  await expect(wires(page)).toHaveCount(count);
  await page.screenshot({ path: `e2e/screenshots/change-it-${test.info().project.name}.png` });
});
