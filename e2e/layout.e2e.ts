// J: every route at both sizes, and the keyboard alone.
import { readFileSync } from "node:fs";
import { boardOf, button, createProject, divider, link, palette, part, run } from "./support/bench";
import { ROOT } from "./support/stack";
import { expect, newAccount, signUp, test } from "./support/test";
import type { Page } from "@playwright/test";

const SIZES = [{ width: 1366, height: 700 }, { width: 390, height: 800 }];
const ERRORS: { code: string }[] = JSON.parse(readFileSync(`${ROOT}/src/core/errors.json`, "utf8"));
const EXPERIMENTS = [
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => `lab1/lab1-${n}`), "divider/voltage-divider",
  ...[1, 2, 3, 4, 5, 6, 7].map((n) => `lab2/lab2-${n}`), ...[1, 2, 3, 4, 5, 6].map((n) => `lab3/lab3-${n}`),
  ...["V-1", "V-2", "V-2-schmitt", "V-2-timer", "V-2-one-shot", "V-3"].map((id) => `digital/${id}`),
  ...[10, 11, 12, 13].map((n) => `wiring/wiring-${n}`), "comms/comms-bpsk",
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((n) => `machines/machines-${n}`),
];
const PARTS = ["resistor", "potentiometer", "capacitor", "inductor", "transformer", "diode", "zener", "led", "transistor", "op-amp",
  "timer-555", "nand-gate", "d-flip-flop", "one-shot", "counter", "lamp", "switch", "loudspeaker", "breadboard", "power-supply",
  "decade-box", "function-generator", "multimeter", "galvanometer", "ammeter-voltmeter", "oscilloscope"];

/** What is wrong with the page as it is drawn: scrolling sideways, or a control under something else. */
const faults = (page: Page) => page.evaluate(() => {
  const found: string[] = [];
  const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  if (wide > 0) found.push(`scrolls sideways by ${wide}px`);
  const controls = document.querySelectorAll<HTMLElement>('button, a[href], input, select, textarea, [role="tab"], [role="slider"]');
  for (const control of controls) {
    if (!control.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || control.closest("[inert]")) continue;
    // A button that is switched off takes no click: zoom out, say, at the smallest zoom.
    if ((control as HTMLButtonElement).disabled) continue;
    // A link to the library's own site, in the corner of every board.
    if (control.closest(".react-flow__attribution")) continue;
    control.scrollIntoView({ block: "center", inline: "center" });
    const box = control.getBoundingClientRect();
    if (!box.width || !box.height) continue;
    // The middle of its first line: a link that wraps has a box round both.
    const first = control.getClientRects()[0] ?? box;
    const hit = document.elementFromPoint(first.x + first.width / 2, first.y + first.height / 2);
    if (hit && (hit === control || control.contains(hit) || (control.closest("label")?.contains(hit) ?? false))) continue;
    const name = (control.getAttribute("aria-label") || control.textContent || control.getAttribute("name") || control.tagName).trim().slice(0, 40);
    found.push(`“${name}” is covered by ${hit ? `${hit.tagName.toLowerCase()}.${hit.getAttribute("class")}` : "nothing: it is off the page"}`);
  }
  window.scrollTo(0, 0);
  return found;
});

async function visit(page: Page, paths: string[], ready = "h1") {
  const wrong: string[] = [];
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const path of paths) {
      await page.goto(`/#/${path}`);
      await expect(page.locator(ready).first(), path).toBeVisible();
      await expect(page.getByText(/^Loading/)).toHaveCount(0);
      wrong.push(...(await faults(page)).map((f) => `${size.width}px #/${path}: ${f}`));
    }
  }
  return wrong;
}

test("J: the site's pages", async ({ page }) => {
  test.setTimeout(180_000);
  const paths = ["", "components", "labs", ...["lab1", "lab2", "lab3", "digital", "wiring", "comms", "machines"].map((l) => `labs/${l}`),
    "about", "gallery", "signin", "signup", "help", ...ERRORS.map((e) => `help/${e.code}`)];
  expect(await visit(page, paths)).toEqual([]);
});

test("J: the component pages and their benches", async ({ page, watch }) => {
  test.setTimeout(240_000);
  watch.refused(404, "/photos/counter.jpg");
  expect(await visit(page, PARTS.map((p) => `components/${p}`))).toEqual([]);
  expect(await visit(page, ["resistor", "capacitor", "inductor", "diode", "zener", "transistor", "op-amp"].map((p) => `components/${p}/try`), ".react-flow__node")).toEqual([]);
});

for (const view of ["manual", "experiment", "solution"])
  test(`J: every experiment's ${view}`, async ({ page }) => {
    test.setTimeout(600_000);
    const ready = view === "manual" ? "main.read h2" : view === "solution" ? ".try-first" : ".workbench";
    expect(await visit(page, EXPERIMENTS.map((e) => `labs/${e}/${view}`), ready)).toEqual([]);
  });

test("J: the pages of a signed-in student", async ({ page }) => {
  await signUp(page, newAccount("A student with a rather long name indeed"));
  const { id } = await createProject(page, "A project with quite a long name to fit in the header", divider());
  expect(await visit(page, ["account", "projects", "classes", "gallery", "", "labs"])).toEqual([]);
  expect(await visit(page, ["open", `projects/${id}`], ".react-flow__controls")).toEqual([]);
  // Each panel of a project.
  for (const size of SIZES) {
    await page.setViewportSize(size);
    for (const name of ["Documentation", "Versions"]) {
      await page.goto(`/#/projects/${id}`);
      await page.getByRole("tab", { name, exact: true }).click();
      expect(await faults(page), `${size.width}px ${name}`).toEqual([]);
    }
  }
});

test("J: the header of a project that could not be saved", async ({ page, account, watch }) => {
  expect(account).toBeTruthy();
  watch.refused(401, "/api/projects");
  const { id } = await createProject(page, "Signed out halfway, with a long name", divider());
  for (const size of SIZES) {
    await page.setViewportSize(size);
    await signUp(page, newAccount());
    const mine = await createProject(page, "Header with the Sign in button", divider());
    await page.goto("about:blank");
    await page.goto(`/#/projects/${mine.id}`);
    await expect(page.locator(".save-state")).toHaveText("Saved");
    await page.context().clearCookies();
    await page.getByRole("tab", { name: "Documentation" }).click();
    await page.getByRole("textbox", { name: "Aim" }).fill("x");
    await expect(page.locator(".save-state")).toHaveText("Not saved: You are signed out.");
    expect(await faults(page), `${size.width}px`).toEqual([]);
  }
  expect(id).toBeTruthy();
});

/** Presses Tab until the element has the focus. */
async function tabTo(page: Page, selector: string, what: string) {
  const target = page.locator(selector).first();
  await expect(target).toBeVisible();
  for (let i = 0; i < 120; i++) {
    if (await target.evaluate((e) => e === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached ${what}`);
}

test("J: signs in and saves a project with the keyboard alone", async ({ page, phone, browserName }) => {
  test.skip(phone, "a phone has no Tab key");
  // Safari, as it comes, steps through links only with Option held.
  const account = await signUp(page);
  await page.context().clearCookies();
  await page.goto("/#/open");
  if (browserName === "webkit") await expect(page.getByRole("heading", { name: "Open lab" })).toBeVisible();
  await tabTo(page, '[title="Add: Resistor"]', "the Resistor button");
  await page.keyboard.press("Enter");
  await expect(page.locator(".react-flow__node")).toHaveCount(1);

  // Loaded afresh, so that Tab starts from the top of the page.
  await page.reload();
  await tabTo(page, ".openbar button", "Save as project");
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The box takes the focus, so that it can be typed in at once, and Esc closes it.
  await expect(dialog.getByLabel("Email")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await page.keyboard.press("Enter");
  await expect(dialog.getByLabel("Email")).toBeFocused();
  await page.keyboard.type(account.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(account.password);
  await page.keyboard.press("Enter");
  await expect(dialog.getByLabel("Name")).toBeFocused();
  await page.keyboard.type("By keyboard");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("By keyboard (main)");
});

test("J: the open lab's buttons stay on screen at laptop widths, with plots showing", async ({ page, account }) => {
  expect(account).toBeTruthy();
  const board = boardOf(
    [part("V1", "vsource", 40, 100, { value: 5 }), part("R1", "resistor", 200, 40, { value: 1000 }), part("GND1", "ground", 40, 240)],
    [link("V1.+", "R1.a"), link("R1.b", "V1.-"), link("V1.-", "GND1.gnd")], { type: "tran", stop: 0.005, step: 0.000005 });
  const { id } = await createProject(page, "Transient", board);
  for (const width of [1100, 1180, 1280]) {
    await page.setViewportSize({ width, height: 720 });
    await page.goto("about:blank");
    await page.goto(`/#/projects/${id}`);
    await expect(page.locator(".react-flow__node").first()).toBeVisible();
    expect((await run(page)).status()).toBe(200);
    // Now there is a Circuit and Plots switch in the toolbar too.
    await expect(page.locator(".toolbar .switch")).toBeVisible();
    expect(await faults(page), `${width}px`).toEqual([]);
  }
});

// The widest circuit, and a lamp wiring board with its solution drawn on it.
for (const [what, path, pick] of [
  ["the widest circuit", "lab2/lab2-3", "regulation"], ["a wiring board", "wiring/wiring-13", ""],
]) {
  test(`J: on a phone ${what} fits the board`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto(`/#/labs/${path}/experiment`);
    if (pick) {
      await page.locator("select.circuits").selectOption({ index: 7 });
      await button(page, "Show circuit").click();
    }
    await expect(page.locator(".react-flow__node").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => {
      const board = document.querySelector(".react-flow__pane")!.getBoundingClientRect();
      return [...document.querySelectorAll(".react-flow__node")].filter((n) => {
        const b = n.getBoundingClientRect();
        return b.left < board.left - 1 || b.right > board.right + 1 || b.top < board.top - 1 || b.bottom > board.bottom + 1;
      }).length;
    })).toBe(0);
  });
}

test("J: on a phone the box of a part's settings folds away, and elsewhere it has no need to", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/#/open");
  await palette(page, "Resistor");
  const box = page.locator(".editor");
  const covers = async () => {
    const { width, height } = (await box.boundingBox())!;
    return width * height;
  };
  const open = await covers();
  await box.getByRole("button", { name: "Hide" }).click();
  await expect(box.getByRole("textbox")).toBeHidden();
  await expect(box.getByRole("button", { name: "Delete" })).toBeHidden();
  expect(await covers()).toBeLessThan(open / 4);
  // It stays folded for the next part, and opens again when asked.
  await palette(page, "Capacitor");
  await expect(box.getByRole("textbox")).toBeHidden();
  await box.getByRole("button", { name: "C1 settings" }).click();
  await expect(box.getByLabel("C1 capacitance (F)")).toBeVisible();

  await page.setViewportSize({ width: 1366, height: 700 });
  await expect(box.locator("button.fold")).toBeHidden();
  await expect(box.getByRole("textbox")).toBeVisible();
});

test("J: Tab stays in the box that is open over the page", async ({ page, browserName }) => {
  await page.goto("/#/open");
  await button(page, "Save as project").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByLabel("Email")).toBeFocused();
  const inside = () => page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  for (const key of ["Tab", "Shift+Tab"]) {
    const reached = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press(key);
      expect(await inside(), `${browserName}: ${key} left the box`).toBe(true);
      reached.add(await page.evaluate(() => document.activeElement!.outerHTML.slice(0, 80)));
    }
    // Every control in it: two fields and three buttons.
    expect(reached.size, key).toBe(5);
  }
});

test("J: the footer sits at the foot of the window on a short page", async ({ page }) => {
  await page.goto("/#/signin");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const footer = page.locator("footer.sitefoot");
  const box = (await footer.boundingBox())!;
  expect(box.y + box.height).toBeCloseTo(page.viewportSize()!.height, 0);
  await expect(footer.getByRole("link")).toHaveCount(0);
});
