// S: a class, from the link to the feedback.
import { button, createProject, divider, NO_DOCS, tab } from "./support/bench";
import { another, saveVersion } from "./support/people";
import { compose } from "./support/stack";
import { expect, newAccount, signUp, test } from "./support/test";
import type { Page } from "@playwright/test";

const box = (page: Page) => page.locator(".assignment-form");

async function handIn(page: Page, project: string) {
  await button(page, "Submit a project").click();
  await box(page).getByLabel("Project").selectOption({ label: project });
  await expect(box(page).getByLabel("Saved version")).toBeVisible();
  await box(page).getByRole("button", { name: "Submit", exact: true }).click();
  await expect(page.locator(".standing")).toHaveText("Submitted");
}

test("S: two students join and submit, the instructor reviews, and each sees only their own", async ({ page, browser, watch }) => {
  test.setTimeout(240_000);
  const account = newAccount("Abebe");
  await signUp(page, account);
  compose(["exec", "-T", "app", "python", "-m", "api.roles", account.email, "instructor", "on"]);
  const reference = await createProject(page, "My reference", divider(5));
  await saveVersion(page, reference, "Answer");
  await page.goto("/#/classes");
  await page.waitForLoadState("networkidle");
  await page.reload();
  await page.getByLabel("New class").fill("Circuits 1");
  await button(page, "Create").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Circuits 1");
  const url = page.url();

  await page.getByText("Add an assignment").click();
  await box(page).getByLabel("Title").fill("Halve it");
  await box(page).getByLabel("Instructions").fill("Make 2.5 V from 5 V.");
  await box(page).getByRole("checkbox").check();
  await box(page).getByLabel("Project").selectOption({ label: "My reference" });
  await expect(box(page).getByLabel("Saved version")).toBeVisible();
  await box(page).getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("link", { name: /Halve it/ })).toContainText("0 of 0 submitted");
  await button(page, "Make a link").click();
  const link = await page.getByRole("textbox", { name: "Link for students" }).inputValue();

  const students: Page[] = [];
  for (const [name, board] of [["Hanna", divider(5)], ["Yonas", { ...divider(5), wires: divider(5).wires.slice(1) }]] as const) {
    const student = await another(browser, page, watch.attach, name);
    // Nothing that a student's browser is sent has the reference in it.
    student.on("response", async (r) => {
      if (r.url().includes("/api/class")) expect(await r.text().catch(() => ""), r.url()).not.toMatch(/reference|My reference|@/);
    });
    const project = await createProject(student, `${name}'s divider`, { ...board, docs: { ...NO_DOCS, aim: `By ${name}` } });
    await saveVersion(student, project, "Final");
    await student.goto(link);
    await expect(student.locator("main")).toContainText("The instructor will see your name, your email");
    await button(student, "Join").click();
    await expect(student.locator(".tasks")).toContainText("Make 2.5 V from 5 V.");
    await handIn(student, `${name}'s divider`);
    students.push(student);
  }
  const [hanna, yonas] = students;

  await page.reload();
  await expect(page.locator(".member-list li")).toHaveCount(2);
  await page.getByRole("link", { name: /Halve it/ }).click();
  await expect(page.locator("tbody tr")).toHaveCount(2);
  await button(page, "Count common errors").click();
  await expect(page.getByRole("region", { name: "Common errors" })).toContainText("1 of 2 submissions have none of these errors.");
  await expect(page.getByRole("link", { name: "A terminal is not connected" })).toHaveAttribute("href", "#/help/unconnected");
  await page.screenshot({ path: `e2e/screenshots/assignment-${test.info().project.name}.png`, fullPage: true });

  await page.getByRole("link", { name: "Open the work of Hanna" }).click();
  await button(page, "Run circuit").click();
  await expect(page.locator(".meters")).toContainText("2.5 V");
  await tab(page, "Documentation");
  await expect(page.locator("#panel-docs")).toContainText("By Hanna");
  await tab(page, "Review");
  await box(page).getByLabel("Feedback").fill("Well wired.");
  await box(page).getByLabel(/^Mark/).fill("90");
  await button(page, "Save review").click();
  await expect(box(page).getByRole("status")).toHaveText("Saved.");
  await page.screenshot({ path: `e2e/screenshots/review-${test.info().project.name}.png` });
  const work = page.url();

  await hanna.reload();
  await expect(hanna.locator(".feedback")).toContainText("90 out of 100");
  await expect(hanna.locator(".feedback")).toContainText("Well wired.");
  await expect(hanna.locator("main")).not.toContainText("Yonas");
  await expect(button(hanna, "Submit again")).toHaveCount(0);

  // The other student has the address, and it leads nowhere.
  watch.refused(404, new URL(work).hash.replace("#", "/api"));
  await yonas.goto(work);
  await expect(yonas.getByRole("alert")).toHaveText("There is no such submission.");
  await yonas.goto(url);
  await expect(yonas.locator(".standing")).toHaveText("Submitted");
  await expect(yonas.locator("main")).not.toContainText("Hanna");
  yonas.once("dialog", (d) => {
    expect(d.message()).toContain("What you have submitted stays with the class");
    void d.accept();
  });
  await button(yonas, "Leave this class").click();
  await expect(yonas.locator("main")).toContainText("You are in no class");
  await page.goto(`${url}/assignments/${(await (await page.context().request.get(`/api${new URL(url).hash.slice(1)}`)).json()).assignments[0].id}`);
  await expect(page.locator("tbody tr", { hasText: "Yonas" })).toContainText("left the class");
  for (const student of students) await student.context().close();
});
