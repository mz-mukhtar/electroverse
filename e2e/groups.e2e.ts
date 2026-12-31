// O: shared projects: invite links, roles, comments and merging.
import { boardOf, button, createProject, divider, node, part, readProject, tab } from "./support/bench";
import { BASE } from "./support/stack";
import { expect, newAccount, signUp, test, type Account } from "./support/test";
import type { Browser, Page } from "@playwright/test";

/** The options of this browser or phone, for a second person's window. */
export async function person(browser: Browser, options: object, attach: (context: any) => void, name: string): Promise<Page> {
  const context = await browser.newContext({ ...options, baseURL: BASE });
  attach(context);
  const page = await context.newPage();
  await signUp(page, newAccount(name));
  return page;
}

async function invite(owner: Page, id: number, role: "editor" | "viewer"): Promise<string> {
  const response = await owner.context().request.post(`/api/projects/${id}/invites`, { data: { role } });
  return (await response.json()).token;
}

test("O: joins by a link after signing up, on the same page", async ({ page, browser, contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, watch }) => {
  watch.refused(404, "/api/invites/");
  await signUp(page, newAccount("Abebe"));
  const { id } = await createProject(page, "Shared bridge", divider());
  await page.goto(`/#/projects/${id}`);
  await tab(page, "People");
  await page.getByRole("region", { name: "Link for editors" }).getByRole("button", { name: "Make a link" }).click();
  const link = await page.getByLabel("Invite link for editors").inputValue();
  expect(link).toMatch(/^http:\/\/127\.0\.0\.1:8199\/#\/join\/[\w-]{43}$/);

  const context = await browser.newContext({ ...contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor });
  watch.attach(context);
  const other = await context.newPage();
  await other.goto(link);
  await expect(other.getByRole("heading", { name: "Join a project" })).toBeVisible();
  const account: Account = newAccount("Sara");
  await button(other, "Sign up").click();
  await other.getByLabel("Name").fill(account.name);
  await other.getByLabel("Email").fill(account.email);
  await other.getByLabel("Password").fill(account.password);
  await other.locator("main form").getByRole("button", { name: "Sign up" }).click();
  await expect(other.locator("main")).toContainText("Shared bridge, a project of Abebe.");
  await expect(other.locator("main")).toContainText("You would join as an editor");
  // Looking joined nothing.
  expect((await readProject(page, id)).members).toEqual([]);
  await button(other, "Join").click();
  await expect(node(other, "R1")).toBeVisible();
  expect((await readProject(page, id)).members).toMatchObject([{ name: "Sara", role: "editor" }]);
  await other.goto("/#/projects");
  await expect(other.locator(".rows.shared")).toContainText("From Abebe. You are an editor.");

  // Switched off, the link is no use to the next person.
  await button(page, "Switch off").click();
  await expect(page.getByLabel("Invite link for editors")).toHaveCount(0);
  await other.goto("about:blank");
  await context.clearCookies();
  await signUp(other, newAccount("Late"));
  await other.goto(link);
  await expect(other.getByRole("alert")).toHaveText("This link has expired or was switched off. Ask the project's owner for a new one.");
  await context.close();
});

test("O: a viewer looks, runs and comments, and changes nothing", async ({ page, browser, contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, watch }) => {
  await signUp(page, newAccount("Abebe"));
  const { id, branch } = await createProject(page, "To look at", divider());
  await page.context().request.post(`/api/projects/${id}/versions`, { data: { branch: branch.id, name: "First" } });
  const viewer = await person(browser, { ...contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor }, watch.attach, "Dawit");
  await viewer.context().request.post("/api/invites/join", { data: { token: await invite(page, id, "viewer") } });
  await viewer.goto(`/#/projects/${id}`);
  await expect(node(viewer, "R1")).toBeVisible();
  await expect(viewer.getByTitle("Add: Resistor")).toBeDisabled();
  await expect(button(viewer, "Clear")).toBeDisabled();
  await node(viewer, "R1").click();
  await expect(viewer.locator(".editor").getByRole("button", { name: "Delete" })).toBeDisabled();
  await viewer.keyboard.press("Delete");
  await expect(node(viewer, "R1")).toBeVisible();
  await button(viewer, "Run circuit").click();
  await expect(viewer.locator(".meters")).toContainText("2.5 V");
  await tab(viewer, "Versions");
  await expect(button(viewer, "Save version")).toHaveCount(0);
  await button(viewer, "Comments on First: 0").click();
  await viewer.getByLabel("Comment on First").fill("<i>Why</i> 2.5 V?");
  await button(viewer, "Add comment").click();
  await expect(viewer.locator(".comments article p")).toHaveText("<i>Why</i> 2.5 V?");

  await page.goto(`/#/projects/${id}`);
  await tab(page, "Versions");
  await button(page, "Comments on First: 1").click();
  await expect(page.locator(".comments article")).toContainText("Dawit");
  expect((await readProject(page, id)).branch.board).toEqual(divider());
  await viewer.context().close();
});

test("O: merges a branch, asking about what both changed", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(422, "/api/simulate"); // the boards are too bare to have readings, and the comparison says so
  const start = [part("R1", "resistor", 200, 40, { value: 1000 }), part("GND1", "ground", 40, 260)];
  const { id, branch } = await createProject(page, "Merging", boardOf(start));
  const request = page.context().request;
  const url = `/api/projects/${id}`;
  const version = (await (await request.post(`${url}/versions`, { data: { branch: branch.id, name: "Start" } })).json()).versions[0].id;
  const idea = (await (await request.post(`${url}/branches`, { data: { name: "idea", version } })).json()).branch.id;
  const save = async (on: number, parts: object[]) =>
    expect((await request.put(`${url}/branches/${on}`, { data: { revision: 1, board: boardOf(parts) } })).status()).toBe(200);
  await save(branch.id, [part("R1", "resistor", 200, 40, { value: 2000 }), start[1], part("C1", "capacitor", 400, 40, { value: 1e-6 })]);
  await save(idea, [part("R1", "resistor", 200, 40, { value: 3000 }), start[1], part("C1", "capacitor", 400, 200, { value: 2e-6 })]);

  await page.goto(`/#/projects/${id}`);
  await tab(page, "Versions");
  await button(page, "Show what differs from main").click();
  await expect(page.locator(".compared")).toContainText("R1 resistance: 2 kΩ → 3 kΩ");
  await expect(page.locator(".compared")).toContainText("could not be simulated");
  await page.locator(".merge").screenshot({ path: `e2e/screenshots/merge-${test.info().project.name}.png` });
  await expect(page.locator(".merge")).toContainText("the one from idea becomes C2");
  await expect(button(page, "Merge")).toBeDisabled();
  await page.getByRole("group", { name: "R1" }).getByLabel(/^idea/).click();
  await button(page, "Merge").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("C1 is now C2");
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Merging (main)");
  await expect(node(page, "C2")).toContainText("2 µF");
  await expect(node(page, "R1")).toContainText("3 kΩ");
  await tab(page, "Versions");
  await expect(page.locator(".version-list li").first()).toContainText("Before merging idea");
});
