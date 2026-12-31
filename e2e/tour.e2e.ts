// I: the guided tour.
import { button } from "./support/bench";
import { expect, test } from "./support/test";
import type { Page } from "@playwright/test";

test.use({ tourSeen: false });

const card = (page: Page) => page.locator(".driver-popover");
const title = (page: Page) => page.locator(".driver-popover-title");
const STEPS = ["Welcome to ElectroVerse", "Meet the components", "Choose a lab", "Pick an experiment", "Read the manual first",
  "The solution can wait", "Build the circuit here", "Change a value", "Check your circuit", "Run the circuit", "Predict, then compare"];

test("I: on a first visit it goes through every step, and does not come back", async ({ page }) => {
  await page.goto("/#/");
  for (const [i, name] of STEPS.entries()) {
    await expect(title(page)).toHaveText(name);
    await expect(page.locator(".driver-popover-progress-text")).toHaveText(`Step ${i + 1} of ${STEPS.length}`);
    await expect(card(page)).toBeInViewport();
    await page.locator(".driver-popover-next-btn").click();
  }
  await expect(card(page)).toHaveCount(0);
  await expect(page).toHaveURL(/#\/labs\/lab1\/lab1-1\/experiment$/);
  await page.reload();
  await page.waitForTimeout(1200);
  await expect(card(page)).toHaveCount(0);
});

test("I: Skip and Esc end it, and “Show me around” brings it back", async ({ page }) => {
  await page.goto("/#/");
  await expect(title(page)).toHaveText(STEPS[0]);
  await page.locator(".driver-popover-next-btn").click();
  await expect(title(page)).toHaveText(STEPS[1]);
  await page.locator(".driver-popover-prev-btn").click();
  await expect(title(page)).toHaveText(STEPS[0]);
  await page.getByRole("button", { name: "Skip the guide" }).click();
  await expect(card(page)).toHaveCount(0);

  await button(page, "Show me around").click();
  await expect(title(page)).toHaveText(STEPS[0]);
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);

  await page.goto("/#/labs/lab2/lab2-2/experiment");
  await button(page, "Show me around").click();
  await expect(title(page)).toHaveText("Build the circuit here");
  await page.keyboard.press("Escape");
  await expect(card(page)).toHaveCount(0);
});

test("I: it does not start over a board or a form of one's own", async ({ page }) => {
  for (const path of ["/#/open", "/#/signup", "/#/help/no-ground", "/#/projects"]) {
    await page.goto(path);
    await page.waitForTimeout(1200);
    await expect(card(page), path).toHaveCount(0);
    await expect(page).toHaveURL(new RegExp(path.replace("/#/", "#/")));
  }
});
