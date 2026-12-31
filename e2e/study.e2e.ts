// L: the attempt log.
import { button, palette } from "./support/bench";
import { python, restart } from "./support/stack";
import { expect, test } from "./support/test";
import type { Page } from "@playwright/test";

const rows = (email: string): [string, string, string][] => JSON.parse(python(`
import json, sqlite3
db = sqlite3.connect("/data/electroverse.db")
print(json.dumps(db.execute("SELECT place, action, codes FROM attempts JOIN users ON users.id = user_id WHERE email = '${email}' ORDER BY attempts.rowid").fetchall()))`));

const study = (page: Page) => page.getByLabel("Record my attempts for the study");

/** One check and one run on the open lab, and one check on a guided bench. */
async function work(page: Page) {
  await page.goto("/#/open");
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await palette(page, "Resistor");
  await button(page, "Check circuit").click();
  const reply = page.waitForResponse("**/api/simulate");
  await button(page, "Run circuit").click();
  await reply;
  await page.goto("/#/labs/lab1/lab1-1/experiment");
  await button(page, "Check my circuit").click();
  await page.waitForTimeout(800);
}

test("L: off until the student switches it on, and stops when they switch it off", async ({ page, account, watch }) => {
  watch.refused(422, "/api/simulate");
  await page.goto("/#/account");
  await expect(study(page)).not.toBeChecked();
  await work(page);
  expect(rows(account.email)).toEqual([]);

  await page.goto("/#/account");
  await study(page).click(); // ticked once the server has said so
  await expect(study(page)).toBeChecked();
  await work(page);
  expect(rows(account.email)).toEqual([
    ["open", "check", "no-ground,unconnected"],
    ["open", "run", "unconnected"],
    ["lab1-1", "check", "part-missing,no-ground"],
  ]);

  await page.goto("/#/account");
  await expect(study(page)).toBeChecked();
  await study(page).click();
  await expect(study(page)).not.toBeChecked();
  await work(page);
  expect(rows(account.email)).toHaveLength(3);
});

test("L: with the server's switch off there is no switch, and nothing is recorded", async ({ page, account, watch }) => {
  watch.refused(422, "/api/simulate");
  await page.goto("/#/account");
  await study(page).click(); // ticked once the server has said so
  await expect(study(page)).toBeChecked();
  await restart({ ENABLE_ATTEMPT_LOG: "" });
  try {
    await page.reload();
    await expect(page.getByRole("heading", { name: "Your account" })).toBeVisible();
    await page.waitForTimeout(800);
    await expect(study(page)).toHaveCount(0);
    const sent: string[] = [];
    page.on("request", (r) => r.url().includes("/api/attempts") && sent.push(r.url()));
    await work(page);
    expect(sent).toEqual([]);
    expect(rows(account.email)).toEqual([]);
  } finally {
    await restart();
  }
});
