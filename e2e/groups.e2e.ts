// O: shared projects: invite links, roles, comments and merging.
import { boardOf, button, createProject, deselect, divider, drag, field, node, palette, part, readProject, saveState, tab } from "./support/bench";
import { BASE } from "./support/stack";
import { expect, newAccount, signUp, test, type Account } from "./support/test";
import type { Browser, Page, WebSocketRoute } from "@playwright/test";
import { format } from "../src/core/units";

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

/** What is on a page's board, as its own drawing shows it. */
const shown = (page: Page) => page.evaluate(() => ({
  parts: [...document.querySelectorAll<HTMLElement>(".react-flow__node")].map((n) => {
    const [x, y] = n.style.transform.match(/-?[\d.]+/g)!.map(Number);
    return `${n.querySelector(".label")?.textContent ?? n.dataset.id} at ${x},${y}`;
  }).sort(),
  wires: [...document.querySelectorAll<HTMLElement>(".react-flow__edge")].map((e) => /^(.*?\..+?)--(.*)$/.exec(e.dataset.id!)!.slice(1).sort().join(" ")).sort(),
}));
/** The same of the draft on the server. */
async function draft(page: Page, id: number, branch: number) {
  const { parts, wires } = (await readProject(page, id, branch)).branch.board;
  const end = (t: { part: string; terminal: string }) => `${t.part}.${t.terminal}`;
  return {
    parts: parts.map(({ part: p, x, y }: any) => `${p.type === "ground" ? p.id : p.type === "voltmeter" ? `${p.id} `
      : `${p.id} ${format(p.value, ({ resistor: "Ω", vsource: "V" } as Record<string, string>)[p.type])}`} at ${x},${y}`).sort(),
    wires: wires.map((w: any) => [end(w.from), end(w.to)].sort().join(" ")).sort(),
  };
}

test("P: four people on one board end up with the same, through a lost connection", async ({ page, browser, contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, watch, phone }) => {
  test.setTimeout(150_000);
  const options = { ...contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor };
  await signUp(page, newAccount("Abebe"));
  const { id, branch } = await createProject(page, "Together", divider());
  const [sara, meron, dawit] = [
    await person(browser, options, watch.attach, "Sara"), await person(browser, options, watch.attach, "Meron"),
    await person(browser, options, watch.attach, "Dawit"),
  ];
  const tokens = { editor: await invite(page, id, "editor"), viewer: await invite(page, id, "viewer") };
  for (const [who, role] of [[sara, "editor"], [meron, "editor"], [dawit, "viewer"]] as const)
    expect((await who.context().request.post("/api/invites/join", { data: { token: tokens[role] } })).status()).toBe(200);

  // Meron's connection can be cut, and kept from coming back.
  let line: { page: WebSocketRoute; server: WebSocketRoute } | undefined;
  let cut = false;
  let deaf = false;
  await meron.routeWebSocket(/\/live\?/, (ws) => {
    if (cut) return void ws.close({ code: 1001 });
    const server = ws.connectToServer();
    line = { page: ws, server };
    server.onMessage((message) => { if (!deaf) ws.send(message); });
  });
  const everyone = [page, sara, meron, dawit];
  const same = async () => {
    await expect(async () => {
      const kept = await draft(page, id, branch.id);
      for (const p of everyone) expect(await shown(p)).toEqual(kept);
    }).toPass({ timeout: 20_000 });
  };
  await Promise.all(everyone.map((p) => p.goto(`/#/projects/${id}`)));
  for (const p of everyone) await expect(p.getByRole("list", { name: "Here now" }).getByRole("listitem")).toHaveCount(4);
  await expect(saveState(dawit)).toHaveText("View only");
  await same();

  // Everyone simulates for themselves, and readings are marked old when the board changes.
  await button(dawit, "Run circuit").click();
  await tab(dawit, "Readings");
  await expect(dawit.locator(".meters")).toContainText("2.5 V");
  await expect(dawit.locator(".tabpanel .old")).toHaveCount(0);
  await node(sara, "R1").click();
  await field(sara, "R1", "resistance").fill("3k");
  await expect(dawit.locator(".tabpanel .old")).toContainText("Old readings");
  await expect(dawit.locator(".meters")).toContainText("2.5 V");
  await expect(page.locator(".meters")).toContainText("not run yet");
  await deselect(sara);

  // Three add a resistor at the same moment, and each goes on to change their own.
  const editors = [page, sara, meron];
  await Promise.all(editors.map(async (p, i) => {
    await palette(p, "Resistor");
    await p.locator(".editor").getByLabel(/^R\d+ resistance/).fill(`${i + 1}1`);
  }));
  await same();
  const { parts } = (await readProject(page, id, branch.id)).branch.board;
  const added = parts.map((p: any) => p.part).filter((p: any) => p.type === "resistor" && p.value < 100);
  expect(added.map((p: any) => p.value).sort()).toEqual([11, 21, 31]);
  expect(added.map((p: any) => p.id).sort()).toEqual(["R3", "R4", "R5"]);

  // Each sees what the others have selected, with a name.
  await deselect(page);
  await deselect(meron);
  await node(sara, "R1").click();
  for (const p of [page, meron, dawit]) await expect(node(p, "R1").locator(".held")).toHaveText("Sara");
  await expect(node(sara, "R1").locator(".held")).toHaveCount(0);
  await page.locator(".canvas").screenshot({ path: `e2e/screenshots/live-${test.info().project.name}.png` });

  // The later change to one part wins, and all of them see it.
  await field(sara, "R1", "resistance").fill("4.7k");
  await expect(node(page, "R1")).toContainText("4.7 kΩ");
  if (!phone) await drag(page, node(page, "R2"), 60, 40, phone);
  await same();

  // One writer to a field.
  await Promise.all([page, sara, dawit].map((p) => tab(p, "Documentation")));
  await sara.getByRole("textbox", { name: "Aim" }).pressSequentially("Divide");
  await expect(page.locator(".docs section").first()).toContainText("Sara is writing");
  await expect(page.getByRole("textbox", { name: "Aim" })).toHaveJSProperty("readOnly", true);
  for (const p of [page, dawit]) await expect(p.getByRole("textbox", { name: "Aim" })).toHaveValue("Divide");
  await sara.getByRole("textbox", { name: "Aim" }).blur();
  await expect(page.getByRole("textbox", { name: "Aim" })).toHaveJSProperty("readOnly", false);

  // Meron adds a part. The server has it, but the connection goes before the answer comes.
  deaf = true;
  await palette(meron, "Capacitor");
  await expect(node(page, "C1")).toBeVisible();
  cut = true;
  await line!.server.close();
  await line!.page.close({ code: 1001 });
  await expect(saveState(meron)).toHaveText("Reconnecting…");
  await expect(meron.getByTitle("Add: Resistor", { exact: true })).toBeDisabled();
  await expect(page.getByRole("list", { name: "Here now" }).getByRole("listitem")).toHaveCount(3);
  // Meanwhile the others go on.
  await field(sara, "R1", "resistance").fill("8.2k");
  await expect(node(page, "R1")).toContainText("8.2 kΩ");
  await expect(node(meron, "R1")).toContainText("4.7 kΩ");
  deaf = cut = false;
  await expect(saveState(meron)).toHaveText("Saved", { timeout: 20_000 });
  await expect(node(meron, "R1")).toContainText("8.2 kΩ");
  expect((await readProject(page, id, branch.id)).branch.board.parts.filter((p: any) => p.part.type === "capacitor")).toHaveLength(1);

  // Undo takes back one's own work only.
  await button(meron, "Undo").click();
  await expect(node(page, "C1")).toHaveCount(0);
  await expect(node(page, "R1")).toContainText("8.2 kΩ");
  await same();

  // The viewer cannot edit, not even by sending messages directly.
  await expect(dawit.getByTitle("Add: Resistor", { exact: true })).toBeDisabled();
  const before = await draft(page, id, branch.id);
  const answer = await dawit.evaluate(([project, b]) => new Promise<any>((resolve, reject) => {
    const ws = new WebSocket(`${location.origin.replace("http", "ws")}/api/projects/${project}/live?branch=${b}&client=${"f".repeat(32)}`);
    ws.onerror = () => reject(new Error("no connection"));
    ws.onmessage = ({ data }) => {
      const message = JSON.parse(data);
      if (message.type === "hello") ws.send(JSON.stringify({ type: "change", seq: 1, ops: [{ op: "remove", id: "R1" }] }));
      if (message.seq === 1 && message.type === "changed") { ws.close(); resolve(message); }
    };
  }), [id, branch.id]);
  expect(answer.ops).toEqual([]);
  expect(answer.refused).toHaveLength(1);
  expect(await draft(page, id, branch.id)).toEqual(before);

  // A version restored by the owner reaches all of them.
  await tab(page, "Versions");
  await page.locator(".save-version").getByLabel("Name").fill("Now");
  await button(page, "Save version").click();
  await tab(meron, "Versions");
  await expect(meron.locator(".version-list li")).toContainText("Now");
  await button(meron, "Clear").click();
  await expect(node(page, "V1")).toHaveCount(0);
  await button(page, "Restore Now").click();
  await expect(node(dawit, "V1")).toBeVisible();
  await expect(saveState(sara)).toContainText("Abebe restored “Now”.");
  await same();

  // Someone removed is out at once.
  await tab(page, "People");
  page.once("dialog", (d) => void d.accept());
  await button(page, "Remove Meron").click();
  await expect(saveState(meron)).toHaveText("You are no longer a member of this project.");
  await expect(meron.getByTitle("Add: Resistor", { exact: true })).toBeDisabled();
  for (const p of [sara, meron, dawit]) await p.context().close();
});

test("P: a private board goes over to the live one when someone joins, and they chat", async ({ page, browser, contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor, watch }) => {
  await signUp(page, newAccount("Abebe"));
  const { id } = await createProject(page, "Talking", divider());
  await page.goto(`/#/projects/${id}`);
  await expect(saveState(page)).toHaveText("Saved");
  await expect(page.getByRole("tab", { name: /^Chat/ })).toHaveCount(0);
  await tab(page, "People");
  await page.getByRole("region", { name: "Link for viewers" }).getByRole("button", { name: "Make a link" }).click();
  const link = await page.getByLabel("Invite link for viewers").inputValue();
  const dawit = await person(browser, { ...contextOptions, viewport, userAgent, isMobile, hasTouch, deviceScaleFactor }, watch.attach, "Dawit");
  await dawit.goto(link);
  await button(dawit, "Join").click();
  await expect(saveState(dawit)).toHaveText("View only");
  // The owner's page finds out by itself.
  await expect(page.getByRole("list", { name: "Here now" }).getByRole("listitem")).toHaveCount(2, { timeout: 20_000 });

  await tab(dawit, "Chat");
  await dawit.getByLabel("Message", { exact: true }).fill("Why is <b>VM1</b> 2.5 V?");
  await button(dawit, "Send").click();
  await expect(dawit.getByRole("log").locator("article p")).toHaveText("Why is <b>VM1</b> 2.5 V?");
  await expect(dawit.getByLabel("Message", { exact: true })).toHaveValue("");
  await page.getByRole("tab", { name: "Chat (1)" }).click();
  await expect(page.getByRole("tab", { name: "Chat", exact: true })).toBeVisible(); // read
  await expect(page.getByRole("log").locator("article")).toContainText("Dawit");
  await page.getByLabel("Message", { exact: true }).fill("Half of 5 V");
  await page.getByLabel("Message", { exact: true }).press("Enter");
  await expect(dawit.getByRole("log").locator("article p")).toHaveText(["Why is <b>VM1</b> 2.5 V?", "Half of 5 V"]);
  await page.screenshot({ path: `e2e/screenshots/chat-${test.info().project.name}.png` });
  await expect(dawit.getByRole("log").getByRole("button", { name: /^Delete the message/ })).toHaveCount(1); // only their own
  await page.getByRole("button", { name: /^Delete the message by Dawit/ }).click(); // the owner may delete any
  await expect(dawit.getByRole("log").locator("article p")).toHaveText(["Half of 5 V"]);

  // The owner still edits, and it shows on the other side.
  await palette(page, "Resistor");
  await expect(node(dawit, "R3")).toBeVisible();
  await dawit.context().close();
});
