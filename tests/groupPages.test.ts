// @vitest-environment jsdom
// The pages of a shared project, with the real bench and a stand-in server.
import { sameBranches } from "../src/ui/projects/Merge";
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { User } from "../src/core/account";
import { noDocs, type ProjectBoard } from "../src/core/board";
import { JoinPage } from "../src/ui/projects/JoinPage";
import { ProjectPage } from "../src/ui/projects/ProjectPage";
import { ProjectsPage } from "../src/ui/projects/ProjectsPage";
import { isWorkPage, parseRoute } from "../src/ui/route";
import { SessionContext } from "../src/ui/session";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
beforeAll(() => {
  globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  globalThis.DOMMatrixReadOnly = class { m22 = 1; } as unknown as typeof DOMMatrixReadOnly;
});

const USER = { name: "Abebe", email: "abebe@example.com" };
let root: Root | undefined;
let page: HTMLElement;

async function mount(element: ReactNode, user: User | null = USER) {
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  await act(async () => root!.render(createElement(SessionContext.Provider, { value: { user, setUser: () => {} } }, element)));
  await act(async () => new Promise((done) => setTimeout(done, 20)));
}
afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  window.location.hash = "";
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
const button = (name: string) => [...page.querySelectorAll("button")].find((b) => b.textContent!.trim() === name || b.getAttribute("aria-label") === name)!;
const press = (name: string) => act(async () => {
  button(name).click();
  await new Promise((done) => setTimeout(done, 20));
});

const resistor = (value: number, x = 40) => ({ part: { id: "R1", type: "resistor" as const, value }, x, y: 40, rotate: 0 as const });
const BOARD: ProjectBoard = { parts: [resistor(1000)], wires: [], analysis: { type: "op" }, docs: noDocs };
const VIEW = {
  id: 3, name: "Bridge", owner: "Abebe", role: "owner", you: 1, invites: [], members: [],
  branches: [{ id: 5, name: "main" }, { id: 6, name: "idea" }],
  versions: [{ id: 8, name: "First", note: "", branch: 5, created_at: 0, by: "Sara", comments: 1 }],
  branch: { id: 5, name: "main", revision: 4, board: BOARD },
};

it("has an address for an invite link, where the guide stays away", () => {
  expect(parseRoute("#/join/abc-DEF_1", false)).toEqual({ page: "join", token: "abc-DEF_1" });
  expect(isWorkPage(parseRoute("#/join/abc", false))).toBe(true);
  expect(parseRoute("#/join", false).page).not.toBe("join");
});

describe("an invite link", () => {
  it("shows the project and joins only by the button", async () => {
    const asked = server({
      "POST /api/invites/look": () => [200, { project: "Bridge", owner: "Sara", role: "viewer", member: null }],
      "POST /api/invites/join": () => [200, { id: 3, role: "viewer" }],
    });
    await mount(createElement(JoinPage, { token: "secret" }));
    for (const words of ["Bridge", "Sara", "a viewer", "not change it"]) expect(page.textContent).toContain(words);
    expect(asked).toEqual([["POST /api/invites/look", { token: "secret" }]]);
    await press("Join");
    expect(asked[1]).toEqual(["POST /api/invites/join", { token: "secret" }]);
    expect(window.location.hash).toBe("#/projects/3");
  });

  it("asks someone signed out to sign in first, on the same page", async () => {
    const asked = server({});
    await mount(createElement(JoinPage, { token: "secret" }), null);
    expect(page.textContent).toContain("Sign in, or sign up");
    expect(asked).toEqual([]);
  });

  it("says plainly that a link is off, and offers a member the project", async () => {
    server({ "POST /api/invites/look": () => [404, { detail: "This link has expired or was switched off." }] });
    await mount(createElement(JoinPage, { token: "old" }));
    expect(page.querySelector('[role="alert"]')!.textContent).toBe("This link has expired or was switched off.");
    expect(button("Join")).toBeUndefined();
    await act(async () => root!.unmount());
    server({ "POST /api/invites/look": () => [200, { project: "Bridge", owner: "Sara", role: "editor", member: 3 }] });
    await mount(createElement(JoinPage, { token: "again" }));
    expect(page.textContent).toContain("You are in it already, as an editor.");
    expect(button("Join")).toBeUndefined();
  });
});

it("lists what is shared with me apart, with the owner and my role", async () => {
  server({ "GET /api/projects": () => [200, { projects: [
    { id: 1, name: "Mine", updated_at: 0, owner: "Abebe", role: "owner" },
    { id: 2, name: "Theirs", updated_at: 0, owner: "Sara", role: "viewer" },
  ] }] });
  await mount(createElement(ProjectsPage));
  const [own, shared] = [...page.querySelectorAll(".rows.projects")].map((l) => l.textContent);
  expect(own).toContain("Mine");
  expect(own).not.toContain("Theirs");
  expect(shared).toContain("From Sara. You are a viewer.");
  expect(page.querySelectorAll(".shared button")).toHaveLength(0);
});

describe("roles", () => {
  it("shows a viewer the board, with nothing to change it by", async () => {
    server({ "GET /api/projects/3": () => [200, { ...VIEW, role: "viewer", you: 2, members: [{ id: 2, name: "Dawit", role: "viewer" }] }] });
    await mount(createElement(ProjectPage, { id: 3 }));
    expect(page.querySelector('.react-flow__node[data-id="R1"]')).not.toBeNull();
    for (const name of ["Undo", "Redo", "Clear"]) expect(button(name).disabled, name).toBe(true);
    for (const area of [".palette", ".settings"]) expect(page.querySelector<HTMLFieldSetElement>(`${area} fieldset`)!.disabled, area).toBe(true);
    expect([...page.querySelectorAll<HTMLTextAreaElement>(".docs textarea")].every((t) => t.readOnly)).toBe(true);
    expect(button("Run circuit").disabled).toBe(false);
    for (const absent of ["Save version", "Restore First", "Create branch", "Make a link"]) expect(button(absent), absent).toBeUndefined();
    expect(page.querySelector(".merge")).toBeNull();
    expect(button("Leave")).toBeDefined();
  });

  it("lets the owner make a link, and shows it once", async () => {
    const asked = server({
      "GET /api/projects/3": () => [200, VIEW],
      "POST /api/projects/3/invites": () => [201, { members: [], invites: [{ role: "viewer", expires_at: 2 ** 31 }], token: "t0ken" }],
      "DELETE /api/projects/3/invites/viewer": () => [200, { members: [], invites: [] }],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    const viewers = page.querySelector('[aria-label="Link for viewers"]')!;
    await act(async () => void viewers.querySelector("button")!.click());
    expect(asked.at(-1)).toEqual(["POST /api/projects/3/invites", { role: "viewer" }]);
    expect(viewers.querySelector("input")!.value).toMatch(/#\/join\/t0ken$/);
    await press("Switch off");
    expect(viewers.querySelector("input")).toBeNull();
  });
});

it("opens the comments of a version, and adds one", async () => {
  const comment = (id: number, by: string, mine: boolean, text: string) => ({ id, by, mine, text, created_at: 0 });
  const first = comment(1, "Sara", false, "<b>Why?</b>");
  const asked = server({
    "GET /api/projects/3": () => [200, { ...VIEW, role: "editor" }],
    "GET /api/projects/3/versions/8/comments": () => [200, { comments: [first] }],
    "POST /api/projects/3/versions/8/comments": (body) => [201, { comments: [first, comment(2, "Abebe", true, body.text)] }],
  });
  await mount(createElement(ProjectPage, { id: 3 }));
  expect(page.querySelector(".version-list")!.textContent).toContain("by Sara");
  await press("Comments on First: 1");
  const comments = page.querySelector(".comments")!;
  expect(comments.querySelector("p")!.textContent).toBe("<b>Why?</b>");
  expect(comments.querySelectorAll("button.link")).toHaveLength(0); // someone else's
  comments.querySelector("textarea")!.value = "Because";
  await act(async () => void comments.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  expect(asked.at(-1)).toEqual(["POST /api/projects/3/versions/8/comments", { text: "Because" }]);
  expect(comments.querySelectorAll("button.link")).toHaveLength(1);
  expect(button("Comments on First: 2")).toBeDefined();
});

describe("merging", () => {
  const preview = {
    main: { ...VIEW.branch, board: { ...BOARD, parts: [resistor(5)] } },
    branch: { id: 6, name: "idea", revision: 2, board: { ...BOARD, parts: [resistor(6)] } },
    known_start: true, renamed: { R2: "R3" },
    questions: [
      { item: "part:R1", main: resistor(5), branch: null },
      { item: "doc:aim", main: { text: "Main's aim" }, branch: { text: "" } },
    ],
  };
  const answers = {
    "GET /api/projects/3": () => [200, VIEW] as [number, unknown],
    "GET /api/projects/3/branches/6/merge": () => [200, preview] as [number, unknown],
    "POST /api/simulate": () => [422, { detail: "There is no ground.", code: "no-ground" }] as [number, unknown],
  };

  it("compares first, asks about each, and merges only when all are picked", async () => {
    const after = { ...VIEW, versions: [{ id: 9, name: "Before merging idea", note: "", branch: 5, created_at: 0 }] };
    const asked = server({
      ...answers,
      "POST /api/projects/3/branches/6/merge": () => [200, { project: after, renamed: { R2: "R3" },
        dropped: [{ from: { part: "R9", terminal: "a" }, to: { part: "R1", terminal: "b" } }] }],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    await press("Show what differs from main");
    expect(page.querySelector(".compared")!.textContent).toContain("R1 resistance: 5 Ω → 6 Ω");
    const merge = page.querySelector(".merge")!;
    for (const words of ["Resistor, 5 Ω", "not on the board", "Main's aim", "(empty)", "becomes R3"]) expect(merge.textContent).toContain(words);
    expect(button("Merge").disabled).toBe(true);
    await press("All from idea");
    expect(button("Merge").disabled).toBe(false);
    await act(async () => void merge.querySelectorAll<HTMLInputElement>('input[name="doc:aim"]')[0].click());
    await press("Merge");
    expect(asked.at(-1)).toEqual(["POST /api/projects/3/branches/6/merge",
      { main: 4, branch: 2, picks: { "part:R1": "branch", "doc:aim": "main" } }]);
    const dialog = page.querySelector('[role="dialog"]')!.textContent;
    for (const words of ["Merged into main", "Before merging idea", "R2 is now R3", "R9 (a) to R1 (b)"]) expect(dialog).toContain(words);
  });

  it("asks to look again when a side has changed", async () => {
    server({ ...answers, "POST /api/projects/3/branches/6/merge": () => [409, { detail: "One of the two branches has changed." }] });
    await mount(createElement(ProjectPage, { id: 3 }));
    await press("Show what differs from main");
    await press("All from main");
    await press("Merge");
    expect(page.querySelector(".save-state")!.textContent).toBe("One of the two branches has changed.");
    expect(button("Merge")).toBeUndefined();
    expect(button("Reload")).toBeUndefined();
  });
});

it("finds nothing to merge between boards that are the same in whatever order", () => {
  const at = (id: string, x: number) => ({ part: { id, type: "resistor" as const, value: 100 }, x, y: 0, rotate: 0 as const });
  const board = { parts: [at("R1", 0), at("R2", 100)], wires: [], analysis: { type: "op" as const }, docs: noDocs };
  expect(sameBranches(board, { ...board, parts: [...board.parts].reverse() })).toBe(true);
  expect(sameBranches(board, { ...board, parts: [at("R1", 10), at("R2", 100)] })).toBe(false);
  expect(sameBranches(board, { ...board, docs: { ...noDocs, aim: "x" } })).toBe(false);
});
