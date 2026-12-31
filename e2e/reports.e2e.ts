// R: a public project and a chat message are reported, and an admin hides them.
import { button, createProject, divider, tab } from "./support/bench";
import { another, saveVersion } from "./support/people";
import { compose } from "./support/stack";
import { expect, newAccount, signUp, test } from "./support/test";
import type { Page } from "@playwright/test";

const inBox = (page: Page) => page.getByRole("dialog");
async function report(page: Page, reason: string) {
  await inBox(page).getByLabel("What is wrong with it?").fill(reason);
  await inBox(page).getByRole("button", { name: "Report", exact: true }).click();
  await expect(inBox(page)).toContainText("Thank you");
  await inBox(page).getByRole("button", { name: "Close" }).click();
}

test("R: a project and a message are reported, and an admin hides both", async ({ page, browser, watch }) => {
  test.setTimeout(180_000);
  const title = `Rude ${Date.now().toString(36)}`;
  await signUp(page, newAccount("Abebe"));
  const project = await createProject(page, title, divider());
  const version = await saveVersion(page, project, "One");
  const api = page.context().request;
  expect((await api.put(`/api/projects/${project.id}/publication`, { data: { version } })).ok()).toBe(true);
  const { token } = await (await api.post(`/api/projects/${project.id}/invites`, { data: { role: "editor" } })).json();
  const sara = await another(browser, page, watch.attach, "Sara");
  expect((await sara.context().request.post("/api/invites/join", { data: { token } })).ok()).toBe(true);
  await sara.context().request.post(`/api/projects/${project.id}/chat`, { data: { text: "Something rude" } });

  // The owner reports Sara's message, and leaves the chat open.
  await page.goto(`/#/projects/${project.id}`);
  await page.getByRole("tab", { name: /^Chat/ }).click();
  await button(page, "Report the message by Sara: Something rude").click();
  await report(page, "Rude words");
  await expect(page.locator(".messages")).toContainText("Something rude");

  // A visitor reports the project, after making an account on the spot.
  const visitor = await another(browser, page, watch.attach, "Dawit");
  await visitor.goto(`/#/public/${project.id}`);
  await button(visitor, "Report").click();
  await report(visitor, "Not theirs");

  // For someone who is not an admin there is nothing at #/admin.
  watch.refused(404, "/api/admin");
  await visitor.goto("/#/admin");
  await expect(visitor.locator("main")).toContainText("There is no page at this address.");

  const account = newAccount("Admin");
  const admin = await another(browser, page, watch.attach);
  await signUp(admin, account);
  expect(compose(["exec", "-T", "app", "python", "-m", "api.roles", account.email, "admin", "on"])).toContain("is now an admin");
  await admin.goto("/#/account");
  await admin.waitForLoadState("networkidle"); // a reload cancels what is still being asked
  await admin.reload();
  await admin.getByRole("link", { name: "reports" }).click();
  const open = admin.getByRole("region", { name: "Open reports" });
  const message = open.locator(".reports > li", { hasText: "Rude words" });
  await expect(message).toContainText("Something rude");
  await admin.screenshot({ path: `e2e/screenshots/admin-${test.info().project.name}.png`, fullPage: true });
  await message.getByRole("button", { name: "Hide" }).click();
  await expect(message).toHaveCount(0);
  // At once, in the chat that is open.
  await expect(page.locator(".messages")).toContainText("Hidden by an admin");
  await expect(page.locator(".messages")).not.toContainText("Something rude");

  await open.getByRole("link", { name: title }).click();
  await expect(admin.getByRole("heading", { level: 1 })).toHaveText(title);
  await admin.goto("/#/admin");
  await open.locator(".reports > li", { hasText: title }).getByRole("button", { name: "Hide" }).click();
  await expect(admin.getByRole("region", { name: "Hidden", exact: true })).toContainText(title);

  watch.refused(404, `/api/public/${project.id}`);
  await visitor.goto(`/#/public/${project.id}`);
  await expect(visitor.getByRole("alert")).toHaveText("This project does not exist, or is not public.");
  await tab(page, "Versions");
  await expect(page.locator(".publish")).toContainText("An admin has hidden this project");
  await page.goto(`/#/public/${project.id}`);
  await expect(page.locator(".publicbar")).toContainText("only you can see this page");
  for (const other of [sara, visitor, admin]) await other.context().close();
});
