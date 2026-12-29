// The first-visit guide: five steps over the experiment screen, using driver.js.
// A step is left out when its target is not on the screen, and the words follow
// the kind of screen: circuit bench, logic, lamp wiring or BPSK.

import { driver, type Driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";
import "./tour.css";

const KEY = "electroverse.tour";
let shownThisTime = false;
let requested = false;
let active: Driver | undefined;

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

interface Stop {
  target: string;
  title: string;
  text: string;
  /** The panel tab to show while this step is up. */
  tab?: string;
}

function stops(screen: ParentNode): Stop[] {
  const has = (selector: string) => screen.querySelector(selector) !== null;
  const kind = has("form#bpsk") ? "bpsk" : has(".pad .wiring") ? "wiring" : has(".pad .djs-holder") ? "logic" : "circuit";
  const value = {
    circuit: ['[data-tour="value"]', "Change a value", "Select a part on the pad to set its value."],
    logic: ['[data-tour="value"]', "Work the inputs", "Click an input to switch it between 0 and 1."],
    wiring: ['[data-tour="value"]', "Wire it up", "Drag from one terminal to another. Press a switch to flip it."],
    bpsk: ["form#bpsk", "Choose the settings", "Set the number of bits and the range of Eb/N0."],
  }[kind];
  const run = {
    circuit: ["Run the circuit", "The simulator solves the circuit and puts the result on the parts and meters."],
    logic: ["Run the circuit", "The outputs follow the inputs as you click."],
    wiring: ["Check your wiring", "Every switch position is tried, and you are told what is wrong."],
    bpsk: ["Run it", "The bits are sent through the noisy channel and the errors counted."],
  }[kind];
  const predict = {
    circuit: "Write down what you expect before you run. The simulated reading appears underneath, under Readings.",
    logic: "Say what each output will do before you change an input. The table appears under Readings.",
    wiring: "Say which lamps will light before you flip a switch. Readings shows them and the check.",
    bpsk: "Guess the error rate before you run. The results appear under Readings.",
  }[kind];
  return [
    { target: '[data-tour="parts"]', title: "Add parts from here", text: "Click a part to put it on the pad. Then drag from one terminal to another to wire it." },
    { target: value[0], title: value[1], text: value[2] },
    { target: '[data-tour="run"]', title: run[0], text: run[1] },
    { target: '[data-tour="predict"]', title: "Predict, then compare", text: predict, tab: "#tab-readings" },
    { target: '[data-tour="manual"]', title: "Stuck? Read the manual", text: "It has the theory and the procedure, and your wiring stays as you left it." },
  ].filter((stop) => has(stop.target));
}

export function endTour() {
  active?.destroy();
  active = undefined;
}

/** Shows the guide from the start. False if nothing on this screen can be pointed at. */
export function startTour(screen: ParentNode = document): boolean {
  endTour();
  const found = stops(screen);
  if (!found.length) return false;
  remember();
  const tab = (selector: string) => screen.querySelector<HTMLElement>(selector)?.click();
  const steps: DriveStep[] = found.map((stop) => ({
    element: () => screen.querySelector(stop.target)!,
    popover: { title: stop.title, description: stop.text },
    onHighlightStarted: () => tab(stop.tab ?? "#tab-steps"),
  }));
  active = driver({
    steps,
    popoverClass: "tour",
    animate: !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
    overlayColor: "var(--ink)",
    overlayOpacity: 0.55,
    stagePadding: 0,
    stageRadius: 6,
    showProgress: true,
    progressText: "Step {{current}} of {{total}}",
    showButtons: ["next", "previous", "close"],
    nextBtnText: "Next",
    prevBtnText: "Back",
    doneBtnText: "Start experimenting",
    onPopoverRender: (popover) => {
      popover.closeButton.textContent = "Skip";
      popover.closeButton.setAttribute("aria-label", "Skip the guide");
      popover.footerButtons.prepend(popover.closeButton);
    },
    onDestroyed: () => tab("#tab-steps"),
  });
  active.drive();
  return true;
}

/** Ask for the guide on the next experiment screen, from a page without one. */
export const requestTour = () => {
  requested = true;
};

/** What an experiment screen does when it opens: replay if asked, else only on the first visit. */
export function openTour(screen?: ParentNode): boolean {
  const asked = requested;
  requested = false;
  return asked || !hasSeen() ? startTour(screen) : false;
}
