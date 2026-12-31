// Q: public projects: publishing, looking signed out, copying.
import { button, createProject, divider, NO_DOCS, node, readProject, saveState, tab } from "./support/bench";
import { BASE } from "./support/stack";
import { expect, newAccount, signUp, test } from "./support/test";
import type { Browser, Page } from "@playwright/test";

/** A window of someone else's, of the same kind as this one, signed in if they have a name. */
export async function another(browser: Browser, page: Page, attach: (context: any) => void, name?: string): Promise<Page> {
  const { userAgent, touch } = await page.evaluate(() => ({ userAgent: navigator.userAgent, touch: navigator.maxTouchPoints > 0 }));
  const context = await browser.newContext({ baseURL: BASE, viewport: page.viewportSize(), userAgent, hasTouch: touch, isMobile: touch });
  attach(context);
  const other = await context.newPage();
  if (name) await signUp(other, newAccount(name));
  return other;
}

export const saveVersion = async (page: Page, project: { id: number; branch: { id: number } }, name: string): Promise<number> => {
  const made = await page.context().request.post(`/api/projects/${project.id}/versions`, { data: { branch: project.branch.id, name } });
  expect(made.status()).toBe(201);
  return (await made.json()).versions[0].id;
};

test("Q: publishes a version, a visitor looks and runs, and another account copies it", async ({ page, browser, watch }) => {
  test.setTimeout(150_000);
  const title = `Halving ${Date.now().toString(36)}`;
  await signUp(page, newAccount("Abebe"));
  const project = await createProject(page, title, { ...divider(6), docs: { ...NO_DOCS, aim: "Halve the voltage. ![board](https://elsewhere.invalid/a.png)" } });
  const { id } = project;
  await saveVersion(page, project, "Good one");
  await page.goto(`/#/projects/${id}`);
  await expect(saveState(page)).toHaveText("Saved");
  await tab(page, "Versions");
  await button(page, "Publish…").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("visible to everyone");
  await expect(dialog).toContainText("your name, Abebe");
  await dialog.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(page.locator(".publish")).toContainText("Public since");

  // Signed out, from the top bar.
  const visitor = await another(browser, page, watch.attach);
  const sites = new Set<string>();
  visitor.on("request", (r) => sites.add(new URL(r.url()).host));
  await visitor.goto("/#/");
  await visitor.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Gallery" }).click();
  await visitor.getByLabel("Search by title").fill(title.toUpperCase());
  await button(visitor, "Search").click();
  await expect(visitor.locator(".gallery-list li")).toHaveCount(1);
  await visitor.getByRole("link", { name: title }).click();
  await expect(visitor.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(visitor.locator(".publicbar")).toContainText("By Abebe");
  await expect(visitor.locator("#panel-docs")).toContainText("Halve the voltage.");
  await expect(visitor.getByRole("link", { name: "Image: board" })).toHaveAttribute("href", "https://elsewhere.invalid/a.png");
  await expect(visitor.locator("#panel-docs img")).toHaveCount(0);
  await button(visitor, "Run circuit").click();
  await expect(visitor.locator(".meters")).toContainText("3 V");
  await visitor.screenshot({ path: `e2e/screenshots/public-${test.info().project.name}.png` });
  expect([...sites]).toEqual([new URL(BASE).host]);
  // It cannot be changed.
  await node(visitor, "R1").click();
  await expect(visitor.locator(".editor").getByRole("button", { name: "Delete" })).toBeDisabled();
  await button(visitor, "Copy to my projects").click();
  await expect(visitor.getByRole("dialog")).toContainText("Sign in to copy");
  await visitor.context().close();

  // The author goes on working: what is public does not move.
  const now = await readProject(page, id);
  await page.context().request.put(`/api/projects/${id}/branches/${now.branch.id}`, { data: { revision: now.branch.revision, board: divider(100) } });

  const sara = await another(browser, page, watch.attach, "Sara");
  await sara.goto(`/#/public/${id}`);
  await button(sara, "Copy to my projects").click();
  await expect(sara.locator(".openbar")).toContainText(`Based on ${title} by Abebe`);
  await expect(node(sara, "V1")).toContainText("6 V");
  const copy = Number(/projects\/(\d+)/.exec(sara.url())![1]);
  expect((await readProject(sara, copy)).members).toEqual([]);

  // Unpublished, the page is gone and the copy stays.
  await page.reload();
  await tab(page, "Versions");
  page.once("dialog", (d) => void d.accept());
  await button(page, "Unpublish").click();
  await expect(button(page, "Publish…")).toBeVisible();
  watch.refused(404, `/api/public/${id}`);
  await sara.goto(`/#/public/${id}`);
  await expect(sara.getByRole("alert")).toHaveText("This project does not exist, or is not public.");
  await sara.goto(`/#/projects/${copy}`);
  await expect(sara.locator(".openbar")).toContainText(`Based on ${title} by Abebe`);
  await sara.context().close();
});
