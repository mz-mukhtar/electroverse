// @vitest-environment jsdom
// Help pages, the checks on the bench, and what is sent to the attempt log.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ERRORS } from "../src/core/errors";
import { About } from "../src/ui/about/About";
import { AccountPage } from "../src/ui/account/AccountPages";
import { App } from "../src/ui/App";
import { LABS } from "../src/ui/catalogue";
import { ExperimentPage } from "../src/ui/experiment/ExperimentPage";
import { Help } from "../src/ui/help/Help";
import { OpenLab } from "../src/ui/projects/OpenLab";
import { parseRoute } from "../src/ui/route";
import { AttemptContext, SessionContext, StudyContext } from "../src/ui/session";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  globalThis.DOMMatrixReadOnly = class { m22 = 1; } as unknown as typeof DOMMatrixReadOnly;
});

const USER = { name: "Abebe", email: "abebe@example.com" };
let root: Root | undefined;
let page: HTMLElement;

async function mount(element: ReactNode) {
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  await act(async () => root!.render(element));
}

beforeEach(() => {
  sessionStorage.clear();
  localStorage.setItem("electroverse.tour", "seen");
});
afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  window.location.hash = "";
  vi.unstubAllGlobals();
});

function server(answers: Record<string, (body: any) => [number, unknown]>) {
  const asked: [string, any][] = [];
  vi.stubGlobal("fetch", async (url: string, request?: RequestInit) => {
    const what = `${request?.method ?? "GET"} ${url}`;
    const body = request?.body ? JSON.parse(request.body as string) : undefined;
    asked.push([what, body]);
    const [status, reply] = answers[what]?.(body) ?? [404, {}];
    return new Response(JSON.stringify(reply), { status });
  });
  return asked;
}

const button = (name: string) => [...page.querySelectorAll("button")].find((b) => b.textContent!.trim() === name)!;
const press = (name: string) => act(async () => void button(name).click());
const palette = (name: string) => act(async () => void page.querySelector<HTMLElement>(`[title="Add: ${name}"]`)!.click());
const wrong = () => [...page.querySelectorAll(".react-flow__node.wrong")].map((n) => n.getAttribute("data-id"));
const logged = () => {
  const log = vi.fn();
  return { log, around: (element: ReactNode) => createElement(AttemptContext.Provider, { value: log }, element) };
};

describe("help pages", () => {
  it("have an address for every code, and fall back to the list", () => {
    expect(parseRoute("#/help", false)).toEqual({ page: "help" });
    expect(parseRoute("#/help/nonsense", false)).toEqual({ page: "help" });
    for (const { code } of ERRORS) expect(parseRoute(`#/help/${code}`, false)).toEqual({ page: "help", code });
  });

  it.each(ERRORS.map((e) => e.code))("%s has a page with a cause, a fix and an example", (code) => {
    const html = renderToStaticMarkup(createElement(Help, { code }));
    for (const heading of ["Cause", "How to fix it", "Example"]) expect(html).toContain(`<h2>${heading}</h2>`);
    expect(html.match(/<p>[^<]{20,}<\/p>/g)!.length).toBe(3);
  });

  it("are all listed", () => {
    const html = renderToStaticMarkup(createElement(Help, {}));
    for (const { code } of ERRORS) expect(html).toContain(`href="#/help/${code}"`);
  });
});

describe("open lab", () => {
  const signedOut = (element: ReactNode) => createElement(SessionContext.Provider, { value: { user: null, setUser: () => {} } }, element);

  it("checks on request, pointing at the part, and still runs", async () => {
    const asked = server({});
    await mount(signedOut(createElement(OpenLab)));
    await press("Check circuit");
    expect(page.querySelector(".report")!.textContent).toContain("The board is empty.");
    await palette("Resistor");
    await press("Check circuit");
    const report = page.querySelector(".report")!;
    expect(report.textContent).toContain("There is no ground.");
    expect(report.textContent).toContain("R1 has no wires.");
    expect(report.textContent).not.toContain("How to fix it");
    expect([...report.querySelectorAll("a")].map((a) => [a.getAttribute("href"), a.target]))
      .toEqual([["#/help/no-ground", "_blank"], ["#/help/unconnected", "_blank"]]);
    expect(wrong()).toEqual(["R1"]);
    expect(button("Run circuit").disabled).toBe(false);
    expect(asked).toEqual([]);
  });

  it("shows a failed run in plain words, with its help page and what looks wrong", async () => {
    server({ "POST /api/simulate": () => [422, { detail: "There is no ground. Add one and wire it to the circuit.", code: "no-ground" }] });
    const { log, around } = logged();
    await mount(around(signedOut(createElement(OpenLab))));
    await palette("Resistor");
    await press("Run circuit");
    const alert = page.querySelector('[role="alert"]')!;
    expect(alert.textContent).toBe("No ground. There is no ground. Add one and wire it to the circuit. Help");
    expect(alert.querySelector("a")!.getAttribute("href")).toBe("#/help/no-ground");
    expect(page.querySelector("#tab-check")!.getAttribute("aria-selected")).toBe("true");
    expect(page.querySelector(".report")!.textContent).toContain("R1 has no wires.");
    expect(wrong()).toEqual(["R1"]);
    expect(log.mock.calls).toEqual([["open", "run", ["no-ground"]]]);
  });

  it("logs a check with its codes, and a good run with none", async () => {
    server({ "POST /api/simulate": () => [200, { type: "op", nodes: {}, terminals: {}, currents: {} }] });
    const { log, around } = logged();
    await mount(around(signedOut(createElement(OpenLab))));
    await palette("Ground");
    await press("Check circuit");
    await press("Run circuit");
    expect(log.mock.calls).toEqual([["open", "check", ["unconnected"]], ["open", "run", []]]);
  });
});

describe("guided lab", () => {
  const bench = createElement(ExperimentPage, {
    lab: LABS.find((l) => l.id === "lab1")!, experiment: "lab1-1", tab: "experiment", preview: false,
  });

  it("says what is wrong, why it matters and how to fix it, with a help link", async () => {
    const { log, around } = logged();
    await mount(around(bench));
    await press("Check my circuit");
    const [first] = page.querySelectorAll(".report li");
    expect(first.querySelector("strong")!.textContent).toContain("still in the tray");
    expect(first.textContent).toContain("Why it matters:");
    expect(first.textContent).toContain("How to fix it:");
    expect(first.querySelector("a")!.getAttribute("href")).toBe("#/help/part-missing");
    expect(log.mock.calls).toEqual([["lab1-1", "check", ["part-missing", "no-ground"]]]);
  });

  it("logs nothing without somewhere to send it", async () => {
    const asked = server({});
    await mount(bench);
    await press("Check my circuit");
    expect(asked).toEqual([]);
  });
});

describe("the attempt log in the app", () => {
  async function check(user: typeof USER | null, attemptLog: boolean) {
    const asked = server({
      "GET /api/account/me": () => [200, { user }],
      "GET /api/features": () => [200, { explain: false, attemptLog }],
      "POST /api/attempts": () => [200, { recorded: false }],
    });
    window.location.hash = "#/open";
    await mount(createElement(App));
    await palette("Resistor");
    await press("Check circuit");
    return asked.filter(([what]) => what === "POST /api/attempts").map(([, body]) => body);
  }

  it("is sent to only when the server keeps one and someone is signed in", async () => {
    expect(await check(USER, true)).toEqual([{ place: "open", action: "check", codes: ["no-ground", "unconnected"] }]);
  });

  it("is not sent to when signed out", async () => expect(await check(null, true)).toEqual([]));

  it("is not sent to when the server keeps none", async () => expect(await check(USER, false)).toEqual([]));
});

describe("account page", () => {
  const account = (studying: boolean) => createElement(StudyContext.Provider, { value: studying },
    createElement(SessionContext.Provider, { value: { user: USER, setUser: () => {} } }, createElement(AccountPage)));

  it("has the switch, off, only where a log is kept", async () => {
    const asked = server({
      "GET /api/account/study": () => [200, { record: false }],
      "PUT /api/account/study": (body) => [200, body],
    });
    await mount(account(true));
    const box = page.querySelector<HTMLInputElement>(".study input")!;
    expect(page.querySelector(".study label")!.textContent).toBe("Record my attempts for the study");
    expect(box.checked).toBe(false);
    await act(async () => void box.click());
    expect(box.checked).toBe(true);
    expect(asked[1]).toEqual(["PUT /api/account/study", { record: true }]);
  });

  it("has none where the server keeps no log", async () => {
    server({});
    await mount(account(false));
    expect(page.querySelector(".study")).toBeNull();
    expect(renderToStaticMarkup(createElement(About))).not.toContain("Record my attempts");
  });
});
