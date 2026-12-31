// D: versions, branches, compare and the limits.
import {
  boardOf, button, createProject, divider, field, link, node, part, readProject, saveState, setValue, tab,
} from "./support/bench";
import { python } from "./support/stack";
import { expect, test } from "./support/test";
import type { Page } from "@playwright/test";

const versions = (page: Page) => page.locator(".version-list li");
const branchBox = (page: Page) => page.getByRole("combobox", { name: "Branch" });
const heading = (page: Page) => page.getByRole("heading", { level: 1 });
const ohms = async (page: Page, id = "R2") => {
  await node(page, id).click();
  return field(page, id, "resistance").inputValue();
};

async function openProject(page: Page, id: number) {
  await page.goto(`/#/projects/${id}`);
  await expect(saveState(page)).toHaveText("Saved");
  await tab(page, "Versions");
}

async function saveVersion(page: Page, name: string, note = "") {
  const before = await versions(page).count();
  await page.locator(".save-version").getByLabel("Name").fill(name);
  await page.locator(".save-version").getByLabel("Note").fill(note);
  await button(page, "Save version").click();
  await expect(versions(page)).toHaveCount(before + 1);
}

async function change(page: Page, value: string) {
  await setValue(page, "R2", "resistance", value);
  await expect(saveState(page)).toHaveText("Saved");
}

async function newBranch(page: Page, from: string, name: string) {
  const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "New branch" }) });
  await form.getByLabel("Starting from").selectOption({ label: from });
  await form.getByLabel("Name").fill(name);
  await form.getByRole("button", { name: "Create branch" }).click();
  await expect(heading(page)).toContainText(`(${name})`);
  await tab(page, "Versions");
}

async function switchTo(page: Page, name: string) {
  await branchBox(page).selectOption({ label: name });
  await expect(heading(page)).toContainText(`(${name})`);
  await expect(saveState(page)).toHaveText("Saved");
}

test("D: saves versions and restores one, keeping unsaved work", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "History", divider());
  await openProject(page, id);
  await saveVersion(page, "As built", "two equal resistors");
  await expect(versions(page)).toContainText(["two equal resistors"]);
  await change(page, "3000"); // in no version
  await tab(page, "Versions");
  await button(page, "Restore As built").click();
  await expect(versions(page)).toHaveCount(2);
  await expect(versions(page).first()).toContainText("Before restoring As built");
  expect(await ohms(page)).toBe("1000");
  await tab(page, "Versions");
  await button(page, "Restore Before restoring As built").click();
  await expect.poll(async () => (await readProject(page, id)).branch.board.parts[2].part.value).toBe(3000);
  await expect(versions(page)).toHaveCount(2); // the restored-over board was already a version
});

test("D: branches keep their own values through several switches", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "Branching", divider());
  await openProject(page, id);
  await saveVersion(page, "Start");
  await change(page, "1100");
  await tab(page, "Versions");
  await newBranch(page, "Start", "high");
  expect(await ohms(page)).toBe("1000"); // from the version, not from main's draft
  await change(page, "2200");
  await tab(page, "Versions");
  await newBranch(page, "Start", "low");
  await change(page, "470");
  await tab(page, "Versions");
  for (const [name, value] of [["main", "1100"], ["high", "2200"], ["low", "470"], ["high", "2200"], ["main", "1100"], ["low", "470"]]) {
    await switchTo(page, name);
    expect(await ohms(page), `the value on ${name}`).toBe(value);
    await tab(page, "Versions");
  }
  // It opens again on the branch that was left open.
  await page.reload();
  await expect(heading(page)).toContainText("(low)");
});

const compare = async (page: Page, from: string, to: string) => {
  const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "Compare" }) });
  await form.locator('select[name="from"]').selectOption({ label: from });
  await form.locator('select[name="to"]').selectOption({ label: to });
  await form.getByRole("button", { name: "Compare" }).click();
  return page.locator(".compared");
};

test("D: compares two versions in DC", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "DC", divider());
  await openProject(page, id);
  await saveVersion(page, "equal");
  await change(page, "3000");
  await tab(page, "Versions");
  await saveVersion(page, "three to one");
  const report = await compare(page, "equal", "three to one");
  await expect(report).toContainText("R2 resistance: 1 kΩ → 3 kΩ");
  await expect(report.getByRole("row", { name: /^VM1/ })).toContainText("2.5 V3.75 V");
});

test("D: compares transient readings, and lists what changed in an AC sweep", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const board = (amplitude: number, analysis: object) => boardOf(
    [part("VS1", "sine", 40, 100, { value: amplitude, frequency: 1000 }), part("R1", "resistor", 200, 40, { value: 1000 }),
     part("VM1", "voltmeter", 340, 100), part("GND1", "ground", 40, 240)],
    [link("VS1.+", "R1.a"), link("R1.b", "VS1.-"), link("VS1.-", "GND1.gnd"), link("VM1.+", "R1.a"), link("VM1.-", "R1.b")], analysis);
  for (const [name, analysis] of [
    ["Transient", { type: "tran", stop: 0.005, step: 0.000005 }],
    ["Sweep", { type: "ac", source: "VS1", start: 10, stop: 1000, points: 21, scale: "log" }],
  ] as const) {
    const { id } = await createProject(page, name, board(2, analysis));
    await openProject(page, id);
    await saveVersion(page, "small");
    await node(page, "VS1").click();
    await field(page, "VS1", "amplitude \\(peak\\)").fill("4");
    await expect(saveState(page)).toHaveText("Saved");
    await tab(page, "Versions");
    await saveVersion(page, "large");
    const report = await compare(page, "small", "large");
    await expect(report).toContainText("VS1 amplitude (peak): 2 V → 4 V");
    if (name === "Transient") await expect(report.getByRole("row", { name: /^VM1/ })).toContainText(/rms 1\.41\d V.*rms 2\.82\d V/);
    else await expect(report).toContainText("a sweep is a plot");
  }
});

test("D: a twenty-first branch is refused in plain words", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(400, "/branches");
  const { id } = await createProject(page, "Bushy", divider());
  await openProject(page, id);
  await saveVersion(page, "Start");
  const version = (await readProject(page, id)).versions[0].id;
  for (let i = 1; i < 20; i++)
    expect((await page.context().request.post(`/api/projects/${id}/branches`, { data: { name: `b${i}`, version } })).status()).toBe(201);
  await page.reload();
  await tab(page, "Versions");
  const form = page.locator("form").filter({ has: page.getByRole("heading", { name: "New branch" }) });
  await form.getByLabel("Name").fill("one too many");
  await form.getByRole("button", { name: "Create branch" }).click();
  await expect(saveState(page)).toHaveText("This project has 20 branches, the most it can hold.");
});

test("D: a two hundred and first version is refused in plain words", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(400, "/versions");
  const { id, branch } = await createProject(page, "Long", divider());
  // Filled in the database: 200 requests would add nothing to the test.
  python(`
import sqlite3
db = sqlite3.connect("/data/electroverse.db")
db.executemany("INSERT INTO versions (project_id, branch_id, name, note, board, created_at) SELECT ?, ?, ?, '', draft, 0 FROM branches WHERE id = ?",
               [(${id}, ${branch.id}, f"v{i}", ${branch.id}) for i in range(200)])
db.commit()`);
  await openProject(page, id);
  await expect(versions(page)).toHaveCount(200);
  await page.locator(".save-version").getByLabel("Name").fill("one too many");
  await button(page, "Save version").click();
  await expect(saveState(page)).toHaveText("This project has 200 versions, the most it can hold.");
});

test("D: a hundred and first project is refused in plain words", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(400, "/api/projects");
  for (let i = 0; i < 100; i++) await createProject(page, `p${i}`);
  await page.goto("/#/projects");
  await expect(page.locator(".rows.projects li")).toHaveCount(100);
  await page.getByLabel("New project").fill("one too many");
  await button(page, "Create").click();
  await expect(page.getByRole("alert")).toHaveText("You have 100 projects, the most there can be. Delete one first.");
});
