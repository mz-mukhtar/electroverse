// E: documentation.
import { button, createProject, divider, readProject, saveState, tab } from "./support/bench";
import { expect, test } from "./support/test";
import type { Page } from "@playwright/test";

const box = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });

async function open(page: Page) {
  const { id } = await createProject(page, "Notes", divider());
  await page.goto(`/#/projects/${id}`);
  await expect(saveState(page)).toHaveText("Saved");
  await tab(page, "Documentation");
  return id;
}

test("E: draws formulas and tables", async ({ page, account }) => {
  expect(account).toBeTruthy();
  await open(page);
  await box(page, "Theory").fill("The output is $V_o = V \\frac{R_2}{R_1 + R_2}$.\n\n| R2 | Vo |\n|---|---|\n| 1k | 2.5 V |\n\n**bold**");
  await button(page, "Preview").click();
  const docs = page.locator(".docs");
  await expect(docs.locator(".katex").first()).toBeVisible();
  await expect(docs.getByRole("cell", { name: "2.5 V" })).toBeVisible();
  await expect(docs.locator("strong")).toHaveText("bold");
  await button(page, "Write").click();
  await expect(box(page, "Theory")).toHaveValue(/V_o/);
});

test("E: HTML and script links do nothing", async ({ page, account }) => {
  expect(account).toBeTruthy();
  await open(page);
  const asked: string[] = [];
  page.on("dialog", (d) => {
    asked.push(`${d.type()} ${d.message()}`);
    void d.dismiss();
  });
  await box(page, "Observations").fill([
    "<img src=x onerror=\"window.hacked=1\">",
    "<script>window.hacked=2</script>",
    "<iframe src=\"javascript:window.hacked=3\"></iframe>",
    "<a href=\"javascript:alert(1)\">raw link</a>",
    "[markdown link](javascript:window.hacked=4)",
    "![picture](javascript:window.hacked=5)",
  ].join("\n\n"));
  await button(page, "Preview").click();
  const docs = page.locator(".docs");
  const bad = docs.locator("a", { hasText: "markdown link" });
  await expect(bad).toBeVisible();
  await bad.click();
  // Nothing happens: the page is not left, nor loaded again.
  await expect(box(page, "Observations").or(bad)).toBeVisible();
  await page.waitForTimeout(500);
  expect(page.url()).toContain("#/projects/");
  await expect(docs.locator("script, iframe, img[onerror]")).toHaveCount(0);
  await expect(docs.locator("a[href^='javascript']")).toHaveCount(0);
  expect(await page.evaluate(() => (window as { hacked?: number }).hacked)).toBeUndefined();
  expect(asked).toEqual([]);
});

test("E: an ordinary link opens in a new tab, and the project stays", async ({ page, account }) => {
  expect(account).toBeTruthy();
  await open(page);
  await box(page, "Theory").fill("[about](/#/about) and [elsewhere](https://example.org/) and [bad](javascript:alert(1))");
  await button(page, "Preview").click();
  const docs = page.locator(".docs");
  for (const name of ["about", "elsewhere"]) {
    const link = docs.getByRole("link", { name });
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  const here = page.url();
  const opened = page.context().waitForEvent("page");
  await docs.getByRole("link", { name: "about" }).click();
  const other = await opened;
  await expect(other.getByRole("heading", { level: 1 })).toHaveText("About ElectroVerse");
  expect(await other.evaluate(() => window.opener)).toBeNull();
  await other.close();
  expect(page.url()).toBe(here);

  // The unsafe one opens nothing, by either button.
  const tabs = page.context().pages().length;
  for (const mouse of ["left", "middle"] as const) await docs.getByText("bad", { exact: true }).click({ button: mouse });
  await page.waitForTimeout(700);
  expect(page.context().pages()).toHaveLength(tabs);
  expect(page.url()).toBe(here);
});

test("E: is saved with versions and comes back with them", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const id = await open(page);
  await box(page, "Aim").fill("the first aim");
  await box(page, "Parts").fill("my own list");
  await tab(page, "Versions");
  await page.locator(".save-version").getByLabel("Name").fill("with notes");
  await button(page, "Save version").click();
  await expect(page.locator(".version-list li")).toHaveCount(1);
  await tab(page, "Documentation");
  await box(page, "Aim").fill("a second aim");
  await expect(saveState(page)).toHaveText("Saved");
  await tab(page, "Versions");
  await button(page, "Restore with notes").click();
  await expect(page.locator(".version-list li")).toHaveCount(2);
  await tab(page, "Documentation");
  await expect(box(page, "Aim")).toHaveValue("the first aim");
  await expect(box(page, "Parts")).toHaveValue("my own list");
  await button(page, "Fill from the board again").click();
  await expect(box(page, "Parts")).toHaveValue(/- R1: Resistor, 1 kΩ/);
  expect((await readProject(page, id)).versions).toHaveLength(2);
});

test("E: each field holds 5,000 characters, and a project too large says so", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(413, "/branches/");
  await open(page);
  const fields = ["Aim", "Parts", "Steps", "Theory", "Observations"];
  await box(page, "Aim").fill("a".repeat(4999));
  await box(page, "Aim").press("End");
  await box(page, "Aim").pressSequentially("bcd");
  await expect(box(page, "Aim")).toHaveValue("a".repeat(4999) + "b");
  await expect(saveState(page)).toHaveText("Saved");
  // Three bytes a letter in Ge'ez: five full fields are past one request.
  for (const name of fields) await box(page, name).fill("ሀ".repeat(5000));
  await expect(saveState(page)).toHaveText("Not saved: The project is too large to save. Shorten the documentation.");
  await box(page, "Theory").fill("short again");
  await box(page, "Observations").fill("");
  await box(page, "Steps").fill("");
  await expect(saveState(page)).toHaveText("Saved");
});
