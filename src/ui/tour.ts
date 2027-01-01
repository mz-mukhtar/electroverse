// The guide: one tour that moves between pages, drawn with driver.js. It runs
// Home, a component, Labs, a lab, an experiment's manual and solution, then its
// bench. It only changes page and panel tab: never a circuit, and it never
// opens a solution.

import { driver, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import "./tour.css";
import { hrefOf } from "./links";
import { isWorkPage, parseRoute } from "./route";

const KEY = "electroverse.tour";

type Page = "home" | "component" | "labs" | "lab" | "manual" | "solution" | "experiment";

interface Stop {
  page: Page;
  /** The first of these found on the page is pointed at. */
  targets: string[];
  words: (screen: ParentNode) => [title: string, text: string];
  /** The panel tab to show on the bench. */
  tab?: string;
}

const says = (title: string, text: string) => () => [title, text] as [string, string];

/** Which kind of bench is on screen, for the words. */
const kindOf = (screen: ParentNode) =>
  screen.querySelector("form#bpsk") ? "bpsk" : screen.querySelector(".pad .mbench") ? "machine" : screen.querySelector(".pad .wiring") ? "wiring"
    : screen.querySelector(".pad .djs-holder") ? "logic" : "circuit";

const onBench = (of: Record<ReturnType<typeof kindOf>, [string, string]>) => (screen: ParentNode) => of[kindOf(screen)];

export const STOPS: Stop[] = [
  { page: "home", targets: ['[data-tour="home"]'],
    words: says("Welcome to ElectroVerse", "An electrical lab in your browser. This short tour goes from a component to an experiment. Skip it whenever you like.") },
  { page: "component", targets: ['[data-tour="part"]'],
    words: says("Meet the components", "Each part has a page: what it does, how to read it, how to test it and how not to break it.") },
  { page: "labs", targets: ['[data-tour="labs"]'],
    words: says("Choose a lab", "The experiments are grouped by subject.") },
  { page: "lab", targets: ['[data-tour="lab"]'],
    words: says("Pick an experiment", "Each row opens one, with one line on what it is for.") },
  { page: "manual", targets: [".onthispage", ".manual"],
    words: says("Read the manual first", "Aim, theory, circuit and procedure, with questions to answer before you run anything.") },
  { page: "solution", targets: [".try-first", ".onthispage"],
    words: says("The solution can wait", "It stays closed until you ask for it. Try the experiment yourself first.") },
  { page: "experiment", targets: ['[data-tour="parts"]'],
    words: (screen) => screen.querySelector(".mode")
      ? ["Build the circuit here", "These are the parts of this circuit. Click one, or drag it to the board. Then drag from one terminal to another to wire it. Show circuit wires it for you."]
      : ["Add parts from here", "Click a part to put it on the pad. Then drag from one terminal to another to wire it."] },
  { page: "experiment", targets: ["form#bpsk", '[data-tour="value"]'],
    words: onBench({
      circuit: ["Change a value", "Select a part on the board to set its value or turn it."],
      logic: ["Work the inputs", "Click an input to switch it between 0 and 1."],
      wiring: ["Wire it up", "Drag from one terminal to another. Press a switch to flip it."],
      bpsk: ["Choose the settings", "Set the number of bits and the range of Eb/N0."],
      machine: ["Set up the bench", "Choose the connections, switch on, and raise the supply. The meters read zero until the power is on."],
    }) },
  { page: "experiment", targets: ['[data-tour="check"]'],
    words: says("Check your circuit", "It compares what you joined with the circuit in the manual, and says what to put right first.") },
  { page: "experiment", targets: ['[data-tour="run"]'],
    words: onBench({
      circuit: ["Run the circuit", "The simulator solves what is on the board and puts the result on the parts and meters. If it cannot, it says why."],
      logic: ["Run the circuit", "The outputs follow the inputs as you click."],
      wiring: ["Check your wiring", "Every switch position is tried, and you are told what is wrong."],
      bpsk: ["Run it", "The bits are sent through the noisy channel and the errors counted."],
      machine: ["Record a reading", "Each press adds what the meters show to your table, and your graphs are drawn from it."],
    }) },
  { page: "experiment", targets: ['aside[data-tour="predict"]'], tab: "#tab-readings",
    words: onBench({
      circuit: ["Predict, then compare", "Write down what you expect before you run. The simulated reading appears underneath."],
      logic: ["Predict, then compare", "Say what each output will do before you change an input. The table appears here."],
      wiring: ["Predict, then compare", "Say which lamps will light before you flip a switch. They are listed here."],
      bpsk: ["Predict, then compare", "Guess the error rate before you run. The results appear here."],
      machine: ["Work it out, then check", "Your readings are here, and under Your results you check what you work out from them."],
    }) },
];

/** The part of the tour the page at this address belongs to. */
function pageAt(hash: string): Page | undefined {
  const route = parseRoute(hash, false);
  if (route.page === "experiment") return route.tab;
  if (route.page === "components") return route.bench ? "experiment" : "component";
  if (route.page === "about" || route.page === "gallery" || isWorkPage(route)) return undefined;
  return route.page;
}

/** Where a step is shown, staying with what the student was looking at. */
export function pathFor(page: Page, from: string): string {
  const route = parseRoute(from, false);
  const experiment = route.page === "experiment" ? hrefOf(route.lab, route.experiment) : hrefOf("lab1", "lab1-1");
  if (page === "home") return "#/";
  if (page === "component") return route.page === "components" && route.item && !route.bench ? from : "#/components/resistor";
  if (page === "labs") return "#/labs";
  if (page === "lab") return route.page === "lab" ? from : hrefOf("lab1");
  if (page === "experiment" && route.page === "components" && route.bench) return from;
  return `${experiment}/${page}`;
}

let shownThisTime = false;
let active: Driver | undefined;
/** Changes whenever the tour moves or ends, so that a late wait does nothing. */
let turn = 0;
let expected = "";

function hasSeen(): boolean {
  if (shownThisTime) return true;
  try {
    return localStorage.getItem(KEY) === "seen";
  } catch {
    return false; // storage is switched off: show it once for this visit
  }
}

function remember() {
  shownThisTime = true;
  try {
    localStorage.setItem(KEY, "seen");
  } catch {
    // Without storage the guide comes back on the next visit.
  }
}

// Going somewhere else by hand, with Back in the browser say, ends the tour.
const strayed = () => {
  if (window.location.hash !== expected) endTour();
};

export function endTour() {
  turn++;
  window.removeEventListener("hashchange", strayed);
  const running = active;
  active = undefined;
  running?.destroy();
}

const clickTab = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();

const find = (selectors: string[]) => {
  for (const selector of selectors) {
    const found = document.querySelector(selector);
    if (found && !found.closest("[hidden]")) return found;
  }
  return null;
};

/** The step's target once its page is drawn, or null if the page has none. */
async function waitFor(stop: Stop, mine: number): Promise<Element | null> {
  for (let tries = 0; tries < 80 && mine === turn; tries++) {
    // A bench is drawn all at once: once it is there, a missing target stays missing.
    const drawn = stop.page !== "experiment" || document.querySelector("main.bench:not([hidden]) .workbench");
    const found = drawn ? find(stop.targets) : null;
    if (found || (drawn && stop.page === "experiment")) return found;
    await new Promise((done) => setTimeout(done, 50));
  }
  return null;
}

async function show(index: number, direction: 1 | -1, from: string): Promise<void> {
  const mine = ++turn;
  const stop = STOPS[index];
  if (!stop) return endTour();
  const path = pathFor(stop.page, from);
  expected = path;
  if (window.location.hash !== path) {
    window.location.hash = path;
    // Let the new page replace the old one, so that nothing of the old one is pointed at.
    await new Promise((done) => setTimeout(done, 100));
  }
  const found = await waitFor(stop, mine);
  if (mine !== turn || !active) return;
  if (!found) return show(index + direction, direction, from);
  if (stop.page === "experiment") clickTab(stop.tab ?? "#tab-steps");
  const [title, description] = stop.words(document);
  const last = index === STOPS.length - 1;
  active.highlight({
    element: found,
    popover: {
      title,
      description,
      showProgress: true,
      progressText: `Step ${index + 1} of ${STOPS.length}`,
      showButtons: index ? ["next", "previous", "close"] : ["next", "close"],
      nextBtnText: last ? "Start experimenting" : "Next",
      prevBtnText: "Back",
      onNextClick: () => (last ? endTour() : void show(index + 1, 1, from)),
      onPrevClick: () => void show(index - 1, -1, from),
      onCloseClick: () => endTour(),
    },
  });
}

/** Shows the guide, beginning at the current page's part of it. */
export function startTour() {
  endTour();
  remember();
  const from = window.location.hash;
  expected = from;
  active = driver({
    popoverClass: "tour",
    animate: !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    overlayColor: "var(--ink)",
    overlayOpacity: 0.55,
    stagePadding: 0,
    stageRadius: 6,
    onPopoverRender: (popover) => {
      popover.closeButton.textContent = "Skip";
      popover.closeButton.setAttribute("aria-label", "Skip the guide");
      popover.footerButtons.prepend(popover.closeButton);
    },
    // Esc ends it inside driver.js.
    onDestroyed: () => {
      if (active) {
        active = undefined;
        endTour();
      }
      clickTab("#tab-steps");
    },
  });
  window.addEventListener("hashchange", strayed);
  const page = pageAt(from);
  void show(Math.max(0, STOPS.findIndex((s) => s.page === page)), 1, from);
}

/** On the first visit to any page. */
export function openTour() {
  if (!hasSeen()) startTour();
}
