// K: who may do what.
import { createProject, divider, saveState, tab, button } from "./support/bench";
import { BASE } from "./support/stack";
import { expect, newAccount, signUp, test } from "./support/test";

test("K: another account gets 404, signed out 401, another origin 403", async ({ page, account, playwright }) => {
  expect(account).toBeTruthy();
  const made = await createProject(page, "Mine", divider());
  const versions = await (await page.context().request.post(`/api/projects/${made.id}/versions`,
    { data: { branch: made.branch.id, revision: 1, name: "v" } })).json();
  const [id, branch, version] = [made.id, made.branch.id, versions.versions[0].id];
  const routes: [string, string, object?][] = [
    ["GET", `/api/projects/${id}`], ["GET", `/api/projects/${id}?branch=${branch}`], ["PATCH", `/api/projects/${id}`, { name: "Taken" }],
    ["PUT", `/api/projects/${id}/branches/${branch}`, { revision: 1, board: divider(9) }],
    ["POST", `/api/projects/${id}/versions`, { branch, revision: 1, name: "x" }], ["GET", `/api/projects/${id}/versions/${version}`],
    ["POST", `/api/projects/${id}/versions/${version}/restore`, { branch, revision: 1 }],
    ["POST", `/api/projects/${id}/branches`, { name: "x", version }], ["DELETE", `/api/projects/${id}`],
  ];
  const before = await (await page.context().request.get(`/api/projects/${id}`)).json();

  const other = await playwright.request.newContext({ baseURL: BASE });
  expect((await other.post("/api/account/signup", { data: newAccount() })).status()).toBe(201);
  const nobody = await playwright.request.newContext({ baseURL: BASE });
  for (const [method, url, data] of routes) {
    expect((await other.fetch(url, { method, data })).status(), `another: ${method} ${url}`).toBe(404);
    expect((await nobody.fetch(url, { method, data })).status(), `signed out: ${method} ${url}`).toBe(401);
    for (const headers of [{ Origin: "http://evil.example" }, { "Sec-Fetch-Site": "cross-site" }] as Record<string, string>[])
      expect((await page.context().request.fetch(url, { method, data, headers })).status(), `origin: ${method} ${url}`).toBe(403);
  }
  for (const [method, url] of [["GET", "/api/projects"], ["POST", "/api/projects"]])
    expect((await nobody.fetch(url, { method, data: method === "POST" ? { name: "x" } : undefined })).status()).toBe(401);
  for (const url of ["/api/account/signin", "/api/account/signup", "/api/account/signout", "/api/account/password", "/api/attempts"])
    expect((await page.context().request.post(url, { data: {}, headers: { Origin: "http://evil.example" } })).status(), url).toBe(403);
  expect((await other.get("/api/projects")).status()).toBe(200);
  expect(await (await other.get("/api/projects")).json()).toEqual({ projects: [] });
  expect(await (await page.context().request.get(`/api/projects/${id}`)).json()).toEqual(before);
  await other.dispose();
  await nobody.dispose();
});

test("K: a page of another site cannot use the session", async ({ page, account, watch, browserName }) => {
  expect(account).toBeTruthy();
  // The same server by another name is another origin to the browser.
  watch.allow(/403|Cross-Origin|CORS|access control|Failed to load|NetworkError|request failed/i);
  await page.goto("http://localhost:8199/");
  const status = await page.evaluate(async (base) => {
    try {
      const r = await fetch(`${base}/api/projects`, { method: "POST", mode: "no-cors", credentials: "include", body: '{"name":"x"}' });
      return r.type;
    } catch {
      return "refused";
    }
  }, BASE);
  expect(["opaque", "refused"], browserName).toContain(status);
  await page.goto("/#/projects");
  await expect(page.locator("main")).toContainText("You have no projects yet.");
});

test("K: script in a name shows as text", async ({ page }) => {
  const evil = '<img src=x onerror="window.hacked=1">';
  let asked = false;
  page.on("dialog", (d) => {
    asked = true;
    void d.dismiss();
  });
  await signUp(page, newAccount(evil));
  await page.goto("/#/");
  await expect(page.getByTitle("Your account")).toHaveText(evil);
  const { id } = await createProject(page, evil, divider());
  await page.goto("/#/projects");
  await expect(page.locator(".rows.projects strong")).toHaveText(evil);
  await page.goto(`/#/projects/${id}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(evil);
  await expect(saveState(page)).toHaveText("Saved");
  await tab(page, "Versions");
  await page.locator(".save-version").getByLabel("Name").fill(evil);
  await page.locator(".save-version").getByLabel("Note").fill(evil);
  await button(page, "Save version").click();
  await expect(page.locator(".version-list strong")).toHaveText(evil);
  await expect(page.locator(".version-list p")).toHaveText(evil);
  await page.goto("/#/account");
  await expect(page.locator("main strong")).toHaveText(evil);
  await expect(page.locator("img[src=x]")).toHaveCount(0);
  expect(await page.evaluate(() => (window as { hacked?: number }).hacked)).toBeUndefined();
  expect(asked).toBe(false);
});

test("K: the session cookie cannot be read by scripts", async ({ page, account }) => {
  expect(account).toBeTruthy();
  await page.goto("/#/");
  expect(await page.evaluate(() => document.cookie)).toBe("");
  const [cookie] = await page.context().cookies();
  expect(cookie).toMatchObject({ name: "session", httpOnly: true, sameSite: "Lax", secure: false });
});
