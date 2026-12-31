// M: the README's commands for whoever runs the server. N: upgrading from phase 1.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { button, createProject, divider, node, palette, saveState, tab } from "./support/bench";
import { BASE, compose, ENV, healthy, PROJECT, ROOT } from "./support/stack";
import { expect, newAccount, signUp, test, type Account } from "./support/test";
import type { Page } from "@playwright/test";

const README = readFileSync(`${ROOT}/README.md`, "utf8");

/** The README's line holding `words`, pointed at the test project and otherwise as written. */
function documented(words: string): string {
  const line = README.split("\n").find((l) => l.startsWith("docker compose ") && l.includes(words));
  expect(line, `no command with “${words}” in README.md`).toBeDefined();
  return line!.replace("docker compose ", `docker compose -p ${PROJECT} `);
}

const shell = (command: string) =>
  execFileSync("bash", ["-c", command], { cwd: ROOT, env: ENV, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], timeout: 300_000 });
/** As a person runs it: in a terminal, which `docker compose exec` expects. */
const inTerminal = (command: string) =>
  execFileSync("script", ["-qec", command, "/dev/null"], { cwd: ROOT, env: ENV, encoding: "utf8", timeout: 300_000 })
    .replace(/\r|\^@|\x00/g, ""); // and the echo of the end of input

async function signIn(page: Page, account: Account) {
  await page.goto("about:blank");
  await page.goto("/#/signin");
  await page.getByLabel("Email").fill(account.email);
  await page.getByLabel("Password").fill(account.password);
  await page.locator("main form").getByRole("button", { name: "Sign in" }).click();
}

test("M: reset a password, back up, copy out and restore, as the README says", async ({ page, watch }) => {
  test.setTimeout(300_000);
  const account = await signUp(page);
  const { id } = await createProject(page, "Kept in the backup", divider(5, 1000, 4700));
  await page.context().clearCookies();

  // Reset.
  const output = inTerminal(documented("api.reset_password").replace("student@example.com", account.email));
  const temporary = /Temporary password: (\S+)/.exec(output)![1];
  watch.refused(401, "/api/account/signin");
  await signIn(page, account);
  await expect(page.getByRole("alert")).toHaveText("Wrong email or password.");
  await signIn(page, { ...account, password: temporary });
  await expect(page.getByTitle("Your account")).toBeVisible();

  // Back up, and copy the file out.
  const printed = inTerminal(documented("api.backup")).trim().split("\n").pop()!.trim();
  expect(printed).toMatch(/^\/data\/backups\/electroverse-\d{8}-\d{6}\.db$/);
  const file = printed.split("/").pop()!;
  const local = join(ROOT, file);
  try {
    shell(documented(" cp app:/data/backups/").replace("electroverse-YYYYmmdd-HHMMSS.db", file));
    expect(existsSync(local)).toBe(true);

    // Something that the restore must take away again.
    await createProject(page, "Made after the backup");

    // Restore: the three lines, in order.
    shell(documented(" stop app"));
    shell(documented("cat > /data/electroverse.db").replace("electroverse-YYYYmmdd-HHMMSS.db", file));
    shell(documented(" start app"));
    await healthy();
    await new Promise((done) => setTimeout(done, 3000)); // see restart() in support/stack.ts
  } finally {
    rmSync(local, { force: true });
  }

  await page.context().clearCookies();
  await signIn(page, { ...account, password: temporary });
  await page.getByRole("link", { name: "My projects" }).click();
  await expect(page.locator(".rows.projects li")).toHaveCount(1);
  await page.getByRole("link", { name: /Kept in the backup/ }).click();
  await expect(saveState(page)).toHaveText("Saved");
  await expect(node(page, "R2")).toContainText("4.7 kΩ");
  // It can still be written to.
  await tab(page, "Documentation");
  await page.getByRole("textbox", { name: "Aim" }).fill("after the restore");
  await expect(saveState(page)).toHaveText("Saved");
  expect(id).toBeTruthy();
});

test("N: a phase-1 database is upgraded, keeping the account", async ({ page }) => {
  test.setTimeout(900_000);
  const old = mkdtempSync(join(tmpdir(), "ev-phase-1-"));
  const account = newAccount("From phase one");
  try {
    execFileSync("bash", ["-c", `git -C '${ROOT}' archive phase-1 | tar -x -C '${old}'`]);
    // The test project alone: its own volume, emptied.
    compose(["down", "-v"]);
    compose(["up", "-d", "--build", "app"], {}, old);
    await healthy();
    const made = await fetch(`${BASE}/api/account/signup`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(account),
    });
    expect(made.status).toBe(201);
    expect((await fetch(`${BASE}/api/projects`)).status, "phase 1 had no projects").toBe(404);
    const cookie = made.headers.get("set-cookie")!.split(";")[0].split("=")[1];
    await page.context().addCookies([{ name: "session", value: cookie, url: BASE }]);
    compose(["up", "-d", "--build", "app"]);
    await healthy();
    await new Promise((done) => setTimeout(done, 3000)); // see restart() in support/stack.ts

    // The session from before the upgrade still holds, and the password works.
    await page.goto("/#/account");
    await expect(page.getByTitle("Your account")).toHaveText("From phase one");
    // The page has finished asking before it is left.
    await expect(page.getByLabel("Record my attempts for the study")).toBeEnabled();
    await page.context().clearCookies();
    await signIn(page, account);
    await expect(page.getByTitle("Your account")).toBeVisible();

    await page.goto("/#/open");
    await palette(page, "Resistor");
    await button(page, "Save as project").click();
    await page.getByRole("dialog").getByLabel("Name").fill("First after the upgrade");
    await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
    await expect(saveState(page)).toHaveText("Saved");
    await tab(page, "Versions");
    await page.locator(".save-version").getByLabel("Name").fill("v1");
    await button(page, "Save version").click();
    await expect(page.locator(".version-list li")).toHaveCount(1);
    await page.goto("/#/account");
    await page.getByLabel("Record my attempts for the study").click();
    await expect(page.getByLabel("Record my attempts for the study")).toBeChecked();
  } finally {
    // Whatever happened, leave the stack running the current code.
    compose(["up", "-d", "--build", "app"]);
    await healthy();
    await new Promise((done) => setTimeout(done, 3000));
    rmSync(old, { recursive: true, force: true });
  }
});
