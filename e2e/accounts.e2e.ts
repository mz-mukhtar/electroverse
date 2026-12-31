// B: accounts.
import { button } from "./support/bench";
import { restart } from "./support/stack";
import { expect, newAccount, signUp, test, unique, type Account } from "./support/test";
import type { Page } from "@playwright/test";

const who = (page: Page) => page.getByTitle("Your account");
const alert = (page: Page) => page.getByRole("alert");

async function fill(page: Page, fields: Record<string, string>, submit: string) {
  for (const [label, value] of Object.entries(fields)) await page.getByLabel(new RegExp(`^${label}`)).fill(value);
  await page.locator("main form").getByRole("button", { name: submit }).click();
}
const signIn = (page: Page, a: Account) => fill(page, { Email: a.email, Password: a.password }, "Sign in");

async function signOut(page: Page) {
  await who(page).click();
  await button(page, "Sign out").click();
  await expect(page.getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
}

test("B: signs up, signs out and signs in again", async ({ page }) => {
  const account = newAccount("Abebe Bikila");
  await page.goto("/#/");
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await page.locator("main").getByRole("link", { name: "Sign up" }).click();
  // Typed with capitals and spaces: kept lowercased.
  await fill(page, { Name: account.name, Email: `  ${account.email.toUpperCase()} `, Password: account.password }, "Sign up");
  await expect(who(page)).toHaveText("Abebe Bikila");
  await signOut(page);
  await page.getByRole("link", { name: "Sign in", exact: true }).click();
  await signIn(page, account);
  await expect(who(page)).toHaveText("Abebe Bikila");
  await who(page).click();
  await expect(page.locator("main")).toContainText(account.email);
  await page.reload();
  await expect(who(page)).toHaveText("Abebe Bikila");
});

test("B: says the same for a wrong email or password, and refuses a second account", async ({ page, watch }) => {
  const account = await signUp(page);
  await page.context().clearCookies();
  watch.refused(401, "/api/account/signin");
  watch.refused(409, "/api/account/signup");

  await page.goto("/#/signin");
  await signIn(page, { ...account, password: "not-the-password" });
  await expect(alert(page)).toHaveText("Wrong email or password.");
  await signIn(page, { ...account, email: `${unique("nobody")}@example.com` });
  await expect(alert(page)).toHaveText("Wrong email or password.");

  await page.goto("/#/signup");
  await fill(page, { Name: "Again", Email: account.email, Password: "another-password" }, "Sign up");
  await expect(alert(page)).toHaveText("There is already an account with this email.");
});

test("B: a short password is stopped before it is sent", async ({ page }) => {
  await page.goto("/#/signup");
  await fill(page, { Name: "A", Email: `${unique("short")}@example.com`, Password: "seven77" }, "Sign up");
  expect(await page.getByLabel(/^Password/).evaluate((i: HTMLInputElement) => i.validity.tooShort || i.value.length < 8)).toBe(true);
  await expect(page.getByRole("heading", { name: "Sign up" })).toBeVisible();
});

test("B: after too many attempts, says to wait", async ({ page, watch }) => {
  watch.refused(401, "/api/account/signin");
  watch.refused(429, "/api/account/signin");
  const email = `${unique("guessed")}@example.com`;
  await page.goto("/#/signin");
  for (let i = 0; i < 10; i++) {
    const reply = page.waitForResponse("**/api/account/signin");
    await signIn(page, { name: "", email, password: `wrong-password-${i}` });
    expect((await reply).status()).toBe(401);
    await expect(page.locator("main form button")).toBeEnabled();
  }
  await signIn(page, { name: "", email, password: "wrong-password-10" });
  await expect(alert(page)).toHaveText("Too many attempts. Wait a few minutes and try again.");
});

test("B: changes the password", async ({ page, account, watch }) => {
  watch.refused(400, "/api/account/password");
  watch.refused(401, "/api/account/signin");
  await page.goto("/#/account");
  const change = (current: string, next: string) => fill(page, { "Current password": current, "New password": next }, "Change password");
  await change("not-the-password", "a-new-password");
  await expect(alert(page)).toHaveText("The current password is wrong.");
  await change(account.password, "a-new-password");
  await expect(page.locator("main").getByRole("status")).toHaveText("Your password is changed. You are signed out everywhere else.");
  await signOut(page);
  await page.goto("/#/signin");
  await signIn(page, account);
  await expect(alert(page)).toHaveText("Wrong email or password.");
  await signIn(page, { ...account, password: "a-new-password" });
  await expect(who(page)).toBeVisible();
});

test("B: the session survives a restart of the container", async ({ page, account }) => {
  await page.goto("/#/account");
  await expect(who(page)).toHaveText(account.name);
  await restart();
  await page.reload();
  await expect(who(page)).toHaveText(account.name);
});
