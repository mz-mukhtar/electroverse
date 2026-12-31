// @vitest-environment jsdom
// The gallery, a public project and publishing one, with the real bench and a stand-in server.
import { createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { noDocs, type ProjectBoard } from "../src/core/board";
import { ProjectPage } from "../src/ui/projects/ProjectPage";
import { Gallery } from "../src/ui/public/Gallery";
import { PublicPage } from "../src/ui/public/PublicPage";
import { isWorkPage, parseRoute } from "../src/ui/route";
import { button, mount, page, press, server, submit, unmount } from "./pageKit";

afterEach(unmount);

const resistor = (id: string, value: number, x: number) => ({ part: { id, type: "resistor" as const, value }, x, y: 40, rotate: 0 as const });
const BOARD: ProjectBoard = {
  parts: [resistor("R1", 1000, 40), resistor("R2", 2000, 200)],
  wires: [{ from: { part: "R1", terminal: "b" }, to: { part: "R2", terminal: "a" } }],
  analysis: { type: "op" }, docs: { ...noDocs, aim: "Halve the **voltage**" },
};
const PUBLIC = { id: 7, title: "Divider", author: "Sara", published_at: 1_700_000_000, board: BOARD, based_on: null, yours: false };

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

describe("publishing", () => {
  const VIEW = {
    id: 3, name: "Bridge", owner: "Abebe", role: "owner", you: 1, invites: [], members: [], based_on: null, publication: null,
    branches: [{ id: 5, name: "main" }],
    versions: [{ id: 9, name: "Second", note: "", branch: 5, created_at: 0, by: "Abebe", comments: 0 }, { id: 8, name: "First", note: "", branch: 5, created_at: 0, by: "Abebe", comments: 0 }],
    branch: { id: 5, name: "main", revision: 4, board: BOARD },
  };
  const publication = { version: 9, title: "Bridge", published_at: 1_700_000_000 };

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
    expect(asked[1]).toEqual(["PUT /api/projects/3/publication", { version: 9 }]);
    expect(page.querySelector(".publish")!.textContent).toContain("Public since");
    expect(page.querySelector(".publish a")!.getAttribute("href")).toBe("#/public/3");
    await press("Unpublish");
    expect(asked[2][0]).toBe("DELETE /api/projects/3/publication");
    expect(page.querySelector(".publish")!.textContent).not.toContain("Public since");
  });

  it("is not offered without a version", async () => {
    server({ "GET /api/projects/3": () => [200, { ...VIEW, versions: [] }] });
    await mount(createElement(ProjectPage, { id: 3 }));
    expect(button("Publish…")).toBeUndefined();
    expect(page.querySelector(".publish")!.textContent).toContain("Save a version first");
  });
});
