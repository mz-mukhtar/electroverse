// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "electroverse.tour";

const BENCH = `
  <aside data-tour="parts"><div class="mode"></div></aside>
  <button data-tour="check">Check my circuit</button>
  <div class="stage" data-tour="value"><div class="pad"></div></div>
  <button data-tour="run">Run circuit</button>
  <aside data-tour="predict"><button id="tab-steps">Steps</button><button id="tab-readings">Readings</button></aside>`;
const MACHINE = `
  <button data-tour="run">Record reading</button>
  <div class="stage" data-tour="value"><div class="pad"><div class="mbench"></div></div></div>
  <aside data-tour="predict"><button id="tab-steps">Steps</button><button id="tab-readings">Readings</button></aside>`;
const LOGIC = `
  <div class="stage" data-tour="value"><div class="pad"><div class="djs-holder"></div></div></div>
  <aside data-tour="predict"></aside>`;

/** A stand-in for the app: what each address draws. */
function draw(hash: string) {
  const [, , , experiment, tab] = hash.split("/");
  if (hash === "#/" || hash === "") return '<div data-tour="home"></div>';
  if (hash.startsWith("#/components/")) return hash.endsWith("/try") ? bench(BENCH.replace(`<div class="mode"></div>`, "").replace(/<button data-tour="check".*/, "")) : '<div data-tour="part"></div>';
  if (hash === "#/about") return "<article></article>";
  if (hash === "#/labs") return '<ul data-tour="labs"></ul>';
  if (!experiment) return '<ol data-tour="lab"></ol>';
  if (tab === "experiment") return bench(experiment === "V-2" ? LOGIC : experiment.startsWith("machines-") ? MACHINE : BENCH);
  if (tab === "solution") return '<a data-tour="solution">Solution</a><section class="try-first"><button id="show">Show the solution</button></section>';
  return '<nav class="onthispage"></nav>';
}
const bench = (inside: string) => `<main class="bench"><div class="workbench">${inside}</div></main>`;
const render = () => {
  // The driver's own elements live beside the page, as beside React's root.
  document.getElementById("root")!.innerHTML = draw(window.location.hash);
};

const card = () => document.querySelector(".driver-popover");
const text = (part: string) => card()?.querySelector(`.driver-popover-${part}`)?.textContent;
const press = (part: string) => card()!.querySelector<HTMLButtonElement>(`.driver-popover-${part}`)!.click();
const settle = () => new Promise((done) => setTimeout(done, 150));

/** The module as a fresh page load at this address has it. */
async function visit(hash: string) {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
  window.history.replaceState(null, "", `/${hash}`);
  render();
  return import("../src/ui/tour");
}

async function walk(steps = 20) {
  const seen: [string, string][] = [];
  for (let i = 0; i < steps; i++) {
    await settle();
    if (!card()) break;
    seen.push([text("title")!, window.location.hash]);
    press("next-btn");
  }
  return seen;
}

beforeEach(() => {
  localStorage.clear();
  window.addEventListener("hashchange", render);
  Element.prototype.scrollIntoView = () => {};
  // No animation, so that a step is in place as soon as it is asked for.
  window.matchMedia = () => ({ matches: true }) as MediaQueryList;
});

afterEach(async () => {
  (await import("../src/ui/tour")).endTour();
  window.removeEventListener("hashchange", render);
  vi.restoreAllMocks();
});

describe("first visit", () => {
  it("goes from Home through every page to the bench", async () => {
    const tour = await visit("#/");
    tour.openTour();
    await settle();
    expect(text("progress-text")).toBe("Step 1 of 11");
    expect(localStorage.getItem(KEY)).toBe("seen");
    expect(await walk()).toEqual([
      ["Welcome to ElectroVerse", "#/"],
      ["Meet the components", "#/components/resistor"],
      ["Choose a lab", "#/labs"],
      ["Pick an experiment", "#/labs/lab1"],
      ["Read the manual first", "#/labs/lab1/lab1-1/manual"],
      ["The solution can wait", "#/labs/lab1/lab1-1/solution"],
      ["Build the circuit here", "#/labs/lab1/lab1-1/experiment"],
      ["Change a value", "#/labs/lab1/lab1-1/experiment"],
      ["Check your circuit", "#/labs/lab1/lab1-1/experiment"],
      ["Run the circuit", "#/labs/lab1/lab1-1/experiment"],
      ["Predict, then compare", "#/labs/lab1/lab1-1/experiment"],
    ]);
    expect(card()).toBeNull();
  });

  it("goes back across pages too", async () => {
    const tour = await visit("#/");
    tour.openTour();
    await settle();
    press("next-btn");
    await settle();
    press("prev-btn");
    await settle();
    expect([text("title"), window.location.hash]).toEqual(["Welcome to ElectroVerse", "#/"]);
    expect(card()!.querySelector<HTMLElement>(".driver-popover-prev-btn")!.style.display).toBe("none");
  });

  it("does not come back on the next visit", async () => {
    (await visit("#/")).openTour();
    await settle();
    const next = await visit("#/labs");
    next.openTour();
    await settle();
    expect(card()).toBeNull();
  });

  it("starts at the page first opened", async () => {
    (await visit("#/labs/lab2")).openTour();
    await settle();
    expect([text("title"), text("progress-text"), window.location.hash]).toEqual(["Pick an experiment", "Step 4 of 11", "#/labs/lab2"]);
  });
});

it("points at something on the page at every step", async () => {
  const tour = await visit("#/");
  tour.openTour();
  for (let step = 1; step <= 11; step++) {
    await settle();
    const target = document.querySelector(".driver-active-element");
    expect(target?.isConnected, `step ${step}`).toBe(true);
    // The solution step is on the closed solution, not on the manual it came from.
    if (step === 6) expect(target!.className).toContain("try-first");
    press("next-btn");
  }
});

describe("skip and Esc", () => {
  it.each(["button", "Escape"])("ends at %s, and no later step follows", async (how) => {
    const tour = await visit("#/");
    tour.openTour();
    await settle();
    if (how === "button") {
      expect(text("close-btn")).toBe("Skip");
      press("close-btn");
    } else window.dispatchEvent(new KeyboardEvent("keyup", { key: "Escape" }));
    await settle();
    expect(card()).toBeNull();
    expect(window.location.hash).toBe("#/");
    tour.openTour();
    await settle();
    expect(card()).toBeNull();
  });

  it("also ends when the student goes elsewhere", async () => {
    const tour = await visit("#/");
    tour.openTour();
    await settle();
    window.location.hash = "#/about";
    await settle();
    expect(card()).toBeNull();
  });
});

describe("replay", () => {
  it.each([
    ["#/components/diode", "Meet the components"],
    ["#/labs/lab2/lab2-3", "Read the manual first"],
    ["#/labs/lab2/lab2-3/solution", "The solution can wait"],
    ["#/labs/lab2/lab2-3/experiment", "Build the circuit here"],
    ["#/components/zener/try", "Add parts from here"],
    ["#/about", "Welcome to ElectroVerse"],
  ])("from %s starts with its own part", async (hash, title) => {
    localStorage.setItem(KEY, "seen");
    const tour = await visit(hash);
    tour.startTour();
    await settle();
    expect(text("title")).toBe(title);
    // It stays with what was on screen; About has no part of its own.
    expect(window.location.hash).toBe(hash === "#/about" ? "#/" : hash.match(/lab2-3$/) ? `${hash}/manual` : hash);
  });

  it("opens no solution", async () => {
    const tour = await visit("#/labs/lab1/lab1-3/solution");
    const opened = vi.fn();
    document.getElementById("show")!.addEventListener("click", opened);
    tour.startTour();
    await walk(1);
    expect(opened).not.toHaveBeenCalled();
  });
});

it("leaves out what a screen does not have, and words the rest for it", async () => {
  const tour = await visit("#/labs/digital/V-2/experiment");
  tour.startTour();
  expect((await walk()).map(([title]) => title)).toEqual(["Work the inputs", "Predict, then compare"]);
});

it("words the steps for the machines bench, which has no parts tray or circuit check", async () => {
  const tour = await visit("#/labs/machines/machines-1/experiment");
  tour.startTour();
  expect((await walk()).map(([title]) => title)).toEqual(["Set up the bench", "Record a reading", "Work it out, then check"]);
});

it("shows Readings for the prediction", async () => {
  const tour = await visit("#/labs/lab1/lab1-1/experiment");
  tour.startTour();
  const readings = vi.fn();
  await settle();
  document.getElementById("tab-readings")!.addEventListener("click", readings);
  await walk(4);
  await settle();
  expect(readings).toHaveBeenCalled();
});

it("works with storage switched off, once for each visit", async () => {
  const blocked = () => { throw new Error("blocked"); };
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
  const tour = await visit("#/");
  tour.openTour();
  await settle();
  expect(card()).not.toBeNull();
  tour.endTour();
  tour.openTour();
  await settle();
  expect(card()).toBeNull();
});
