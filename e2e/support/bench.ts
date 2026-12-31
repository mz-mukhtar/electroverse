// Working the bench as a student does.
import { expect, type APIResponse, type Locator, type Page } from "@playwright/test";

export const node = (page: Page, id: string) => page.locator(`.react-flow__node[data-id="${id}"]`);
export const handle = (page: Page, pin: string) => {
  const [id, terminal] = pin.split(".");
  return node(page, id).locator(`.react-flow__handle[data-handleid="${terminal}"]`);
};
export const wires = (page: Page) => page.locator(".react-flow__edge");
export const palette = (page: Page, name: string) => page.getByTitle(`Add: ${name}`, { exact: true }).click();
export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true }).click();

/** Clicks bare board, so that nothing is selected and no settings float over it. */
export const deselect = (page: Page) => page.locator(".react-flow__pane").first().click({ position: { x: 6, y: 6 } });

/** Clicks a wire where it shows: it runs under the parts it joins. */
export async function clickWire(page: Page, wire: Locator) {
  const at = await wire.evaluate((path: SVGPathElement) => {
    path.scrollIntoView({ block: "center" });
    const to = path.getScreenCTM()!;
    for (let share = 0.02; share < 1; share += 0.02) {
      const p = path.getPointAtLength(path.getTotalLength() * share).matrixTransform(to);
      if (document.elementFromPoint(p.x, p.y) === path) return { x: p.x, y: p.y };
    }
    return null;
  });
  expect(at, "no part of the wire can be clicked").not.toBeNull();
  await page.mouse.click(at!.x, at!.y);
}

/** Pans the board with a finger until a terminal is on it, as one does with a large circuit on a phone. */
async function reach(page: Page, pin: string) {
  const pane = page.locator(".react-flow__pane").first();
  await pane.scrollIntoViewIfNeeded();
  for (let tries = 0; tries < 8; tries++) {
    const [at, board] = [(await handle(page, pin).boundingBox())!, (await pane.boundingBox())!];
    const [x, y] = [at.x + at.width / 2, at.y + at.height / 2];
    // Nothing over it: not the edge of the board, the zoom buttons or the box of the selected part's settings.
    if (await handle(page, pin).evaluate((el) => {
      const b = el.getBoundingClientRect();
      return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === el;
    })) return;
    const bare = await pane.evaluate((el) => {
      const b = el.getBoundingClientRect();
      for (let py = b.top + 30; py < b.bottom - 30; py += 20)
        for (let px = b.left + 30; px < b.right - 30; px += 20) if (document.elementFromPoint(px, py) === el) return { x: px, y: py };
      return null;
    });
    expect(bare, "no bare board to pan by").not.toBeNull();
    const limit = (d: number, most: number) => Math.max(-most, Math.min(most, d));
    await swipe(page, bare!.x, bare!.y, limit(board.x + board.width / 2 - x, 150), limit(board.y + board.height / 3 - y, 150));
  }
}

async function swipe(page: Page, x: number, y: number, dx: number, dy: number) {
  const finger = await page.context().newCDPSession(page);
  const at = (type: "touchStart" | "touchMove" | "touchEnd", px: number, py: number) =>
    finger.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x: px, y: py }] });
  await at("touchStart", x, y);
  for (let i = 1; i <= 8; i++) await at("touchMove", x + (dx * i) / 8, y + (dy * i) / 8);
  await at("touchEnd", x + dx, y + dy);
}

/** By dragging from one terminal to the other; on a phone by tapping one, then the other. */
export async function connect(page: Page, from: string, to: string, phone: boolean) {
  const before = await wires(page).count();
  if (phone) {
    await reach(page, from);
    await handle(page, from).tap();
    await reach(page, to);
    await handle(page, to).tap();
  } else {
    await handle(page, from).hover();
    await page.mouse.down();
    const box = (await handle(page, to).boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 6 });
    await page.mouse.up();
  }
  await expect(wires(page), `wire ${from} to ${to}`).toHaveCount(before + 1);
}

/** Drags a part by its middle, with the mouse or a finger. */
export async function drag(page: Page, target: Locator, dx: number, dy: number, phone: boolean) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  if (phone) await swipe(page, x, y, dx, dy);
  else {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 8 });
    await page.mouse.up();
  }
}

export const field = (page: Page, id: string, label: string) => page.locator(".editor").getByLabel(new RegExp(`^${id} ${label} \\(`));

export async function setValue(page: Page, id: string, label: string, text: string) {
  await node(page, id).click();
  await field(page, id, label).fill(text);
  await field(page, id, label).blur();
  await deselect(page);
}

/** Presses Run and returns the simulator's reply. */
export async function run(page: Page) {
  const reply = page.waitForResponse((r) => r.url().endsWith("/api/simulate"));
  await button(page, "Run circuit").click();
  return reply;
}

/** The board the open lab keeps, as it would be saved. */
export const scratch = (page: Page) =>
  page.evaluate(() => JSON.parse(sessionStorage.getItem("electroverse.open") ?? "null"));

// ---- Boards made ahead of time, for setup ----

export const part = (id: string, type: string, x: number, y: number, more: object = {}) =>
  ({ part: { id, type, ...more }, x, y, rotate: 0 });
export const link = (a: string, b: string) => {
  const end = (pin: string) => ({ part: pin.split(".")[0], terminal: pin.split(".")[1] });
  return { from: end(a), to: end(b) };
};
export const NO_DOCS = { aim: "", parts: null, steps: "", theory: "", observations: "" };
export const boardOf = (parts: object[], links: object[] = [], analysis: object = { type: "op" }, docs: object = NO_DOCS) =>
  ({ parts, wires: links, analysis, docs });

/** A source and two resistors to ground, with a voltmeter on the second. */
export const divider = (volts = 5, r1 = 1000, r2 = 1000) => boardOf(
  [part("V1", "vsource", 40, 100, { value: volts }), part("R1", "resistor", 200, 40, { value: r1 }),
   part("R2", "resistor", 200, 160, { value: r2 }), part("VM1", "voltmeter", 360, 160), part("GND1", "ground", 40, 260)],
  [link("V1.+", "R1.a"), link("R1.b", "R2.a"), link("R2.b", "V1.-"), link("V1.-", "GND1.gnd"),
   link("VM1.+", "R2.a"), link("VM1.-", "R2.b")]);

export async function createProject(page: Page, name: string, board?: object) {
  const response: APIResponse = await page.context().request.post("/api/projects", { data: { name, board } });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()) as { id: number; branch: { id: number; revision: number; board: any } };
}

export const readProject = async (page: Page, id: number, branch?: number) =>
  (await page.context().request.get(`/api/projects/${id}${branch ? `?branch=${branch}` : ""}`)).json();

export const saveState = (page: Page) => page.locator(".save-state");
