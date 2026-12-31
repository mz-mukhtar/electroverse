// C: projects.
import {
  button, connect, createProject, deselect, divider, field, node, palette, readProject, saveState, setValue, tab, wires,
} from "./support/bench";
import { expect, newAccount, signUp, test } from "./support/test";
import type { Page } from "@playwright/test";

const aim = (page: Page) => page.getByRole("textbox", { name: "Aim" });
async function openProject(page: Page, id: number) {
  await page.goto(`/#/projects/${id}`);
  await expect(saveState(page)).toHaveText("Saved");
}
const aimOf = async (page: Page, id: number) => (await readProject(page, id)).branch.board.docs.aim;

test("C: saving from signed out keeps the board", async ({ page, phone }) => {
  const account = newAccount();
  await page.goto("/#/open");
  await palette(page, "Resistor");
  await palette(page, "Ground");
  await deselect(page);
  await connect(page, "R1.b", "GND1.gnd", phone);
  await button(page, "Save as project").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Your board stays as it is.");
  await dialog.getByRole("button", { name: "Sign up" }).click();
  await dialog.getByLabel("Name").fill(account.name);
  await dialog.getByLabel("Email").fill(account.email);
  await dialog.getByLabel("Password").fill(account.password);
  await dialog.locator("form").getByRole("button", { name: "Sign up" }).click();
  await expect(dialog.getByRole("heading")).toHaveText("Save as a project");
  await dialog.getByLabel("Name").fill("Kept board");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kept board (main)");
  await expect(node(page, "R1")).toBeVisible();
  await expect(wires(page)).toHaveCount(1);
  // The open lab is empty again.
  await page.goto("/#/open");
  await expect(page.locator(".react-flow__node")).toHaveCount(0);
});

test("C: creates, renames and deletes, after asking", async ({ page, account }) => {
  expect(account).toBeTruthy();
  await page.goto("/#/");
  await page.getByRole("link", { name: "My projects" }).click();
  await page.getByLabel("New project").fill("First try");
  await button(page, "Create").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("First try (main)");
  await page.getByRole("link", { name: "My projects" }).click();

  await button(page, "Rename").click();
  await page.getByLabel("New name for First try").fill("Second name");
  await button(page, "Save name").click();
  const row = page.locator(".rows.projects li");
  await expect(row).toContainText("Second name");

  page.once("dialog", (d) => void d.dismiss());
  await button(page, "Delete").click();
  await expect(row).toHaveCount(1);
  page.once("dialog", (d) => {
    expect(d.message()).toContain("cannot be undone");
    void d.accept();
  });
  await button(page, "Delete").click();
  await expect(row).toHaveCount(0);
  await expect(page.locator("main")).toContainText("You have no projects yet.");
});

test("C: saves by itself, and says so", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "Autosave", divider());
  await openProject(page, id);
  await setValue(page, "R1", "resistance", "2.2k");
  await expect(saveState(page)).toHaveText("Saving…");
  await expect(saveState(page)).toHaveText("Saved");
  await page.reload();
  await node(page, "R1").click();
  await expect(field(page, "R1", "resistance")).toHaveValue("2200");
});

test("C: a value the server refuses is said in plain words", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(422, "/branches/");
  const { id } = await createProject(page, "Zero", divider());
  await openProject(page, id);
  await setValue(page, "R1", "resistance", "0");
  await expect(saveState(page)).toHaveText("Not saved: R1: the resistance should be at least 1 mΩ");
  await setValue(page, "R1", "resistance", "10");
  await expect(saveState(page)).toHaveText("Saved");
});

test("C: a value too large, or a setting the server cannot keep, is said plainly", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(422, "/branches/");
  const { id } = await createProject(page, "Large", divider());
  await openProject(page, id);
  await setValue(page, "R1", "resistance", "1e13");
  await expect(saveState(page)).toHaveText("Not saved: R1: the resistance should be at most 1000 GΩ");
  await setValue(page, "R1", "resistance", "1000");
  await expect(saveState(page)).toHaveText("Saved");
  await page.getByLabel("analysis").selectOption("ac");
  await page.getByLabel("points", { exact: true }).fill("1e21");
  await expect(saveState(page)).toHaveText("Not saved: The number of points is too large");
  await page.getByLabel("points", { exact: true }).fill("11");
  await expect(saveState(page)).toHaveText("Saved");
});

test("C: keeps a change made just before leaving for another page", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "Leaving", divider());
  await openProject(page, id);
  await tab(page, "Documentation");
  await aim(page).fill("typed and gone");
  await page.getByRole("link", { name: "My projects" }).first().click();
  await expect.poll(() => aimOf(page, id)).toBe("typed and gone");
  await page.goBack();
  await tab(page, "Documentation");
  await expect(aim(page)).toHaveValue("typed and gone");
});

test("C: closing the tab right after a change warns, or the change is already saved", async ({ page, account, browserName }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "Closing", divider());
  await openProject(page, id);
  await tab(page, "Documentation");
  await aim(page).click();
  await aim(page).pressSequentially("closed at once");
  let warned = false;
  page.on("dialog", (d) => {
    warned = d.type() === "beforeunload";
    void d.dismiss(); // stay
  });
  await page.close({ runBeforeUnload: true });
  const context = page.context();
  // Either the browser asked, or the page had saved before it went.
  await expect.poll(async () => warned || (page.isClosed() && (await context.request.get(`/api/projects/${id}`)
    .then((r) => r.json())).branch.board.docs.aim === "closed at once"), { message: `${browserName}: no warning and not saved` }).toBe(true);
  if (!page.isClosed()) await expect(saveState(page)).toHaveText("Saved");
});

test("C: reloading right after a change does not lose it silently", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const { id } = await createProject(page, "Reloading", divider());
  await openProject(page, id);
  await tab(page, "Documentation");
  await aim(page).click();
  await aim(page).pressSequentially("reloaded at once");
  let warned = false;
  page.once("dialog", (d) => {
    warned = true;
    void d.dismiss();
  });
  await page.evaluate(() => setTimeout(() => location.reload(), 0));
  await expect.poll(async () => warned || (await aimOf(page, id)) === "reloaded at once").toBe(true);
});

test("C: a second tab cannot overwrite the first, and Reload shows what was saved", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(409, "/branches/");
  const { id } = await createProject(page, "Two tabs", divider());
  await openProject(page, id);
  const second = await page.context().newPage();
  await openProject(second, id);
  await tab(page, "Documentation");
  await aim(page).fill("from the first tab");
  await expect(saveState(page)).toHaveText("Saved");

  await tab(second, "Documentation");
  await aim(second).fill("from the second tab");
  await expect(saveState(second)).toContainText("changed somewhere else");
  expect(await aimOf(page, id)).toBe("from the first tab");

  const reload = button(second, "Reload");
  // It must be on the header, not under the bench.
  expect((await reload.boundingBox())!.y).toBeLessThan((await second.locator("main.bench").boundingBox())!.y);
  await reload.click();
  await expect(saveState(second)).toHaveText("Saved");
  await tab(second, "Documentation");
  await expect(aim(second)).toHaveValue("from the first tab");
});

test("C: an ended session offers to sign in, and then saves the change", async ({ page, account, watch }) => {
  watch.refused(401, "/api/projects");
  const { id } = await createProject(page, "Expired", divider());
  await openProject(page, id);
  await page.context().clearCookies();
  await tab(page, "Documentation");
  await aim(page).fill("written while signed out");
  await expect(saveState(page)).toHaveText("Not saved: You are signed out.");
  await button(page, "Sign in").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(account.email);
  await dialog.getByLabel("Password").fill(account.password);
  await dialog.locator("form").getByRole("button", { name: "Sign in" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(saveState(page)).toHaveText("Saved");
  await expect(aim(page)).toHaveValue("written while signed out");
  expect(await aimOf(page, id)).toBe("written while signed out");
  await expect(node(page, "R1")).toBeVisible();
});

test("C: someone signed out is asked to sign in", async ({ page }) => {
  const account = await signUp(page);
  const { id } = await createProject(page, "Private", divider());
  await page.context().clearCookies();
  await page.goto(`/#/projects/${id}`);
  await expect(page.getByRole("heading", { name: "Sign in to open this project" })).toBeVisible();
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.locator("main form").getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Private (main)");
});
