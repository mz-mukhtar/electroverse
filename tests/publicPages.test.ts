// @vitest-environment jsdom
// The gallery, a public project and publishing one, with the real bench and a stand-in server.
import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { noDocs, type ProjectBoard } from "../src/core/board";
import { setupOf, whyNotRebuild } from "../src/core/rebuild";
import { ProjectPage } from "../src/ui/projects/ProjectPage";
import { Gallery } from "../src/ui/public/Gallery";
import { PublicPage } from "../src/ui/public/PublicPage";
import { RebuildPage } from "../src/ui/public/RebuildPage";
import { isWorkPage, parseRoute } from "../src/ui/route";
import { button, mount, page, press, server, settle, submit, unmount } from "./pageKit";

afterEach(unmount);

const resistor = (id: string, value: number, x: number) => ({ part: { id, type: "resistor" as const, value }, x, y: 40, rotate: 0 as const });
const BOARD: ProjectBoard = {
  parts: [resistor("R1", 1000, 40), resistor("R2", 2000, 200)],
  wires: [{ from: { part: "R1", terminal: "b" }, to: { part: "R2", terminal: "a" } }],
  analysis: { type: "op" }, docs: { ...noDocs, aim: "Halve the **voltage**" },
};
const SOUND: ProjectBoard = {
  ...BOARD,
  parts: [{ part: { id: "V1", type: "vsource", value: 5 }, x: 0, y: 0, rotate: 0 }, resistor("R1", 1000, 40), { part: { id: "GND1", type: "ground" }, x: 0, y: 90, rotate: 0 }],
  wires: [
    { from: { part: "V1", terminal: "+" }, to: { part: "R1", terminal: "a" } }, { from: { part: "R1", terminal: "b" }, to: { part: "V1", terminal: "-" } },
    { from: { part: "V1", terminal: "-" }, to: { part: "GND1", terminal: "gnd" } },
  ],
};
const PUBLIC = { id: 7, title: "Divider", author: "Sara", published_at: 1_700_000_000, board: BOARD, based_on: null, rebuild: false, yours: false };

it("has addresses for the gallery and a public project, and the guide stays off the latter", () => {
  expect(parseRoute("#/gallery", false)).toEqual({ page: "gallery" });
  expect(parseRoute("#/public/7", false)).toEqual({ page: "public", project: 7 });
  for (const odd of ["#/public", "#/public/x", "#/public/0", "#/public/-1"]) expect(parseRoute(odd, false)).toEqual({ page: "gallery" });
  expect(isWorkPage(parseRoute("#/public/7", false))).toBe(true);
});

describe("gallery", () => {
  const entry = (id: number) => ({ id, title: `Circuit ${id}`, author: "Sara", published_at: 1_700_000_000 });

  it("lists, turns pages and searches by title", async () => {
    const asked = server({
      "GET /api/public?search=&page=1": () => [200, { projects: [entry(9)], total: 30, pages: 2 }],
      "GET /api/public?search=&page=2": () => [200, { projects: [entry(1)], total: 30, pages: 2 }],
      "GET /api/public?search=RC+%26+L&page=1": () => [200, { projects: [], total: 0, pages: 1 }],
    });
    await mount(createElement(Gallery), null);
    expect(page.querySelector(".gallery-list a")!.getAttribute("href")).toBe("#/public/9");
    expect(page.textContent).toContain("By Sara");
    expect(page.textContent).toContain("Page 1 of 2");
    expect(button("Newer").disabled).toBe(true);
    vi.stubGlobal("scrollTo", () => {});
    await press("Older");
    expect(page.textContent).toContain("Circuit 1");
    expect(button("Older").disabled).toBe(true);
    await submit({ search: " RC & L " });
    expect(page.textContent).toContain("No title has “RC & L” in it.");
    expect(asked).toHaveLength(3);
  });
});

describe("a public project", () => {
  it("is shown signed out, to run and not to change", async () => {
    server({ "GET /api/public/7": () => [200, PUBLIC] });
    await mount(createElement(PublicPage, { id: 7 }), null);
    expect(page.querySelector("h1")!.textContent).toBe("Divider");
    expect(page.textContent).toContain("By Sara");
    expect(page.querySelectorAll(".react-flow__node")).toHaveLength(2);
    expect(page.querySelector("#tab-docs")!.getAttribute("aria-selected")).toBe("true");
    expect(page.querySelector("#panel-docs")!.textContent).toContain("Aim");
    expect(page.querySelector("#panel-docs")!.textContent).not.toContain("Theory"); // nothing was written there
    expect(button("Run circuit").disabled).toBe(false);
    for (const absent of ["Undo", "Redo", "Clear", "Check circuit", "Save version"]) expect(button(absent), absent).toBeUndefined();
    expect(page.querySelector(".palette, #tab-versions, #tab-people, #tab-chat")).toBeNull();
    expect(page.querySelector<HTMLFieldSetElement>(".settings fieldset")!.disabled).toBe(true);
  });

  it("asks for an account to copy", async () => {
    const asked = server({ "GET /api/public/7": () => [200, PUBLIC] });
    await mount(createElement(PublicPage, { id: 7 }), null);
    await press("Copy to my projects");
    expect(page.querySelector('[role="dialog"]')!.textContent).toContain("Sign in to copy");
    expect(asked).toHaveLength(1);
  });

  it("copies and opens the copy", async () => {
    server({ "GET /api/public/7": () => [200, { ...PUBLIC, based_on: { title: "Old one", author: "Dawit" } }], "POST /api/public/7/copy": () => [201, { id: 12 }] });
    await mount(createElement(PublicPage, { id: 7 }));
    expect(page.textContent).toContain("Based on Old one by Dawit");
    await press("Copy to my projects");
    expect(window.location.hash).toBe("#/projects/12");
  });

  it("says why a copy cannot be made", async () => {
    server({ "GET /api/public/7": () => [200, PUBLIC], "POST /api/public/7/copy": () => [400, { detail: "You have 100 projects." }] });
    await mount(createElement(PublicPage, { id: 7 }));
    await press("Copy to my projects");
    expect(page.querySelector('[role="alert"]')!.textContent).toBe("You have 100 projects.");
  });

  it("says so when there is none", async () => {
    server({});
    await mount(createElement(PublicPage, { id: 7 }), null);
    expect(page.querySelector('[role="alert"]')!.textContent).toBe("This project does not exist, or is not public.");
  });
});

describe("rebuilding", () => {
  const REBUILD = { ...PUBLIC, board: SOUND, rebuild: true };

  it("is linked only when the author allows it", async () => {
    server({ "GET /api/public/7": () => [200, REBUILD] });
    await mount(createElement(PublicPage, { id: 7 }), null);
    expect([...page.querySelectorAll("a")].find((a) => a.textContent === "Rebuild this")!.getAttribute("href")).toBe("#/public/7/rebuild");
    await unmount();
    server({ "GET /api/public/7": () => [200, { ...REBUILD, rebuild: false }] });
    await mount(createElement(PublicPage, { id: 7 }), null);
    expect(page.textContent).not.toContain("Rebuild this");
    await unmount();
    server({ "GET /api/public/7": () => [200, { ...REBUILD, rebuild: false }] });
    await mount(createElement(RebuildPage, { id: 7 }), null);
    expect(page.querySelector('[role="alert"]')!.textContent).toContain("cannot be rebuilt");
  });

  it("hands out the author's parts unwired, checks with the guided lab's words and sends nothing", async () => {
    const asked = server({ "GET /api/public/7": () => [200, REBUILD] });
    await mount(createElement(RebuildPage, { id: 7 }), null);
    expect(page.querySelectorAll(".react-flow__node, .react-flow__edge")).toHaveLength(0);
    expect([...page.querySelectorAll(".tray button")].map((b) => b.textContent)).toEqual(["V1 5 V", "R1 1 kΩ", "Ground"]);
    expect(page.querySelector("#panel-docs")!.textContent).toContain("Aim");
    await press("Check my circuit");
    expect(page.querySelector(".report")!.textContent).toContain("still in the tray");
    // A part put on the board is still there after a look at the finished circuit.
    await act(async () => page.querySelector<HTMLElement>(".tray button")!.click());
    await press("Show the circuit");
    expect(page.querySelectorAll(".react-flow__node")).toHaveLength(3);
    expect(button("Check my circuit")).toBeUndefined();
    await press("Back to building");
    expect([...page.querySelectorAll(".react-flow__node")].map((n) => n.getAttribute("data-id"))).toEqual(["V1"]);
    expect(asked.map(([what]) => what)).toEqual(["GET /api/public/7"]);
  });

  it("takes only what can be checked", () => {
    const wire = (a: string, b: string) => ({ from: { part: a.split(".")[0], terminal: a.split(".")[1] }, to: { part: b.split(".")[0], terminal: b.split(".")[1] } });
    expect(whyNotRebuild(SOUND)).toBeUndefined();
    expect(whyNotRebuild({ ...SOUND, wires: SOUND.wires.slice(1) })).toContain("a terminal with no wire");
    expect(whyNotRebuild({ ...SOUND, wires: [...SOUND.wires, wire("V1.+", "V1.-")] })).toContain("Check circuit finds something");
    const ground = (id: string) => ({ part: { id, type: "ground" as const }, x: 0, y: 0, rotate: 0 as const });
    expect(whyNotRebuild({ ...SOUND, parts: [...SOUND.parts, ground("GND2")], wires: [...SOUND.wires, wire("GND2.gnd", "V1.-")] })).toContain("one ground");
    expect(whyNotRebuild({ ...SOUND, parts: [...SOUND.parts, ...Array.from({ length: 28 }, (_, i) => resistor(`X${i}`, 1, 0))] })).toContain("at most 30");
    expect(setupOf("x", SOUND).layout.R1).toEqual({ x: 40, y: 40, rotate: 0 });
  });
});

describe("publishing", () => {
  const VIEW = {
    id: 3, name: "Bridge", owner: "Abebe", role: "owner", you: 1, invites: [], members: [], based_on: null, publication: null,
    branches: [{ id: 5, name: "main" }],
    versions: [{ id: 9, name: "Second", note: "", branch: 5, created_at: 0, by: "Abebe", comments: 0 }, { id: 8, name: "First", note: "", branch: 5, created_at: 0, by: "Abebe", comments: 0 }],
    branch: { id: 5, name: "main", revision: 4, board: BOARD },
  };
  const publication = { version: 9, title: "Bridge", published_at: 1_700_000_000, rebuild: false };

  it("says what everyone will see before anything is sent, and can be taken back", async () => {
    vi.stubGlobal("confirm", () => true);
    const asked = server({
      "GET /api/projects/3": () => [200, VIEW],
      "PUT /api/projects/3/publication": () => [200, { publication }],
      "DELETE /api/projects/3/publication": () => [200, { publication: null }],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    await press("Publish…");
    const dialog = page.querySelector('[role="dialog"]')!;
    for (const words of ["visible to everyone", "your name, Abebe", "the circuit", "documentation"]) expect(dialog.textContent).toContain(words);
    expect(asked).toHaveLength(1);
    await press("Publish");
    expect(asked[1]).toEqual(["PUT /api/projects/3/publication", { version: 9, rebuild: false }]);
    expect(page.querySelector(".publish")!.textContent).toContain("Public since");
    expect(page.querySelector(".publish a")!.getAttribute("href")).toBe("#/public/3");
    await press("Unpublish");
    expect(asked[2][0]).toBe("DELETE /api/projects/3/publication");
    expect(page.querySelector(".publish")!.textContent).not.toContain("Public since");
  });

  it("switches Rebuild this on only for a circuit that Check circuit finds nothing in", async () => {
    const on = vi.fn(() => [200, { publication: { ...publication, rebuild: true } }] as [number, unknown]);
    const boards = [BOARD, SOUND];
    server({
      "GET /api/projects/3": () => [200, { ...VIEW, publication }],
      "GET /api/projects/3/versions/9": () => [200, { id: 9, name: "Second", note: "", board: boards.shift() }],
      "PUT /api/projects/3/publication/rebuild": on,
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    const box = () => page.querySelector<HTMLInputElement>('.publish input[type="checkbox"]')!;
    await act(async () => box().click());
    await settle();
    expect(page.textContent).toContain("A circuit to rebuild needs a ground.");
    expect(on).not.toHaveBeenCalled();
    expect(box().checked).toBe(false);
    await act(async () => box().click());
    await settle();
    expect(on).toHaveBeenCalledWith({ on: true });
    expect(box().checked).toBe(true);
  });

  it("is not offered without a version", async () => {
    server({ "GET /api/projects/3": () => [200, { ...VIEW, versions: [] }] });
    await mount(createElement(ProjectPage, { id: 3 }));
    expect(button("Publish…")).toBeUndefined();
    expect(page.querySelector(".publish")!.textContent).toContain("Save a version first");
  });
});
