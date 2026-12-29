// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "electroverse.tour";
const BENCH = `
  <a data-tour="manual">Manual</a>
  <aside data-tour="parts"></aside>
  <div class="stage" data-tour="value"><div class="pad"></div></div>
  <button data-tour="run">Run circuit</button>
  <aside data-tour="predict"><button id="tab-steps">Steps</button><button id="tab-readings">Readings</button></aside>`;
const LOGIC = `
  <a data-tour="manual">Manual</a>
  <div class="stage" data-tour="value"><div class="pad"><div class="djs-holder"></div></div></div>
  <aside data-tour="predict"></aside>`;

const card = () => document.querySelector(".driver-popover");
const text = (part: string) => card()?.querySelector(`.driver-popover-${part}`)?.textContent;
const press = (part: string) => card()!.querySelector<HTMLButtonElement>(`.driver-popover-${part}`)!.click();
const settle = () => new Promise((done) => setTimeout(done, 30));

/** The module as a fresh page load has it. */
async function visit(screen = BENCH) {
  vi.resetModules();
  document.body.innerHTML = screen;
  return import("../src/ui/tour");
}

beforeEach(() => {
  localStorage.clear();
  Element.prototype.scrollIntoView = () => {};
  // No animation, so that a step is in place as soon as it is asked for.
  window.matchMedia = () => ({ matches: true }) as MediaQueryList;
});

afterEach(async () => {
  (await import("../src/ui/tour")).endTour();
  vi.restoreAllMocks();
});

describe("first visit", () => {
  it("shows five steps, and remembers that it did", async () => {
    const tour = await visit();
    expect(tour.openTour()).toBe(true);
    await settle();
    expect(text("title")).toBe("Add parts from here");
    expect(text("progress-text")).toBe("Step 1 of 5");
    expect(localStorage.getItem(KEY)).toBe("seen");
  });

  it("goes through to the end, showing Readings for the prediction", async () => {
    const tour = await visit();
    const readings = vi.fn();
    document.getElementById("tab-readings")!.addEventListener("click", readings);
    tour.openTour();
    const titles = [];
    for (let step = 1; step <= 5; step++) {
      await settle();
      titles.push(text("title"));
      if (step === 4) expect(readings).toHaveBeenCalled();
      if (step === 5) expect(text("next-btn")).toBe("Start experimenting");
      press("next-btn");
    }
    expect(titles).toEqual(["Add parts from here", "Change a value", "Run the circuit", "Predict, then compare", "Stuck? Read the manual"]);
    await settle();
    expect(card()).toBeNull();
  });

  it("does not come back on the next visit", async () => {
    (await visit()).openTour();
    const next = await visit();
    expect(next.openTour()).toBe(false);
    expect(card()).toBeNull();
  });
});

describe("skip", () => {
  it("closes at the Skip button and stays closed", async () => {
    const tour = await visit();
    tour.openTour();
    await settle();
    expect(text("close-btn")).toBe("Skip");
    press("close-btn");
    expect(card()).toBeNull();
    expect((await visit()).openTour()).toBe(false);
  });

  it("closes at Esc", async () => {
    const tour = await visit();
    tour.openTour();
    await settle();
    window.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape" }));
    await settle();
    expect(card()).toBeNull();
  });
});

describe("replay", () => {
  it("starts again from the first step when asked", async () => {
    localStorage.setItem(KEY, "seen");
    const tour = await visit();
    expect(tour.startTour()).toBe(true);
    await settle();
    expect(text("progress-text")).toBe("Step 1 of 5");
    press("close-btn");
    expect(tour.startTour()).toBe(true);
    await settle();
    expect(text("title")).toBe("Add parts from here");
  });

  it("asked for from another page, shows on the next experiment screen only", async () => {
    localStorage.setItem(KEY, "seen");
    const tour = await visit();
    tour.requestTour();
    expect(tour.openTour()).toBe(true);
    tour.endTour();
    expect(tour.openTour()).toBe(false);
  });
});

it("leaves out what a screen does not have, and words the rest for it", async () => {
  const tour = await visit(LOGIC);
  tour.openTour();
  await settle();
  expect(text("title")).toBe("Work the inputs");
  expect(text("progress-text")).toBe("Step 1 of 3");
});

it("works with storage switched off, once for each visit", async () => {
  const blocked = () => { throw new Error("blocked"); };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  const tour = await visit();
  expect(tour.openTour()).toBe(true);
  tour.endTour();
  expect(tour.openTour()).toBe(false);
});
