// @vitest-environment jsdom
// The open lab and project pages with the real bench, and a stand-in server.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { User } from "../src/core/account";
import type { ProjectBoard } from "../src/core/board";
import { Documentation } from "../src/ui/projects/Documentation";
import { OpenLab } from "../src/ui/projects/OpenLab";
import { ProjectPage } from "../src/ui/projects/ProjectPage";
import Preview, { safeAddress } from "../src/ui/projects/Preview";
import { SessionContext } from "../src/ui/session";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// What React Flow asks of a browser and jsdom does not have.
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

async function mount(element: ReactNode, user: User | null = USER, setUser: (u: User | null) => void = () => {}) {
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  await act(async () => root!.render(createElement(SessionContext.Provider, { value: { user, setUser } }, element)));
}
async function unmount() {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
}

beforeEach(() => sessionStorage.clear());
afterEach(async () => {
  await unmount();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  window.location.hash = "";
});

/** Answers by "METHOD address"; what was asked is kept. */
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
const key = (k: string, more: KeyboardEventInit = {}, on: EventTarget = window) =>
  act(async () => void on.dispatchEvent(new KeyboardEvent("keydown", { key: k, ctrlKey: true, bubbles: true, ...more })));
/** The parts on the board, by name. */
const onBoard = () => [...page.querySelectorAll(".react-flow__node")].map((n) => n.getAttribute("data-id"));
const scratch = () => JSON.parse(sessionStorage.getItem("electroverse.open")!);
const palette = (name: string) => act(async () => void page.querySelector<HTMLElement>(`[title="Add: ${name}"]`)!.click());

describe("open lab", () => {
  it("has every part, the analysis choice and no reference to check against", async () => {
    await mount(createElement(OpenLab), null);
    expect(page.querySelectorAll('[title^="Add: "]')).toHaveLength(18);
    expect(page.querySelector(".settings select")).not.toBeNull();
    expect(page.querySelector(".circuits")).toBeNull();
    for (const absent of ["Build it yourself", "Check my circuit", "Steps"]) expect(page.textContent).not.toContain(absent);
    expect(onBoard()).toEqual([]);
  });

  it("undoes and redoes, by button and by keys", async () => {
    await mount(createElement(OpenLab), null);
    expect(button("Undo").disabled).toBe(true);
    await palette("Resistor");
    await palette("Capacitor");
    expect(onBoard()).toEqual(["R1", "C1"]);
    await press("Undo");
    expect(onBoard()).toEqual(["R1"]);
    await press("Redo");
    expect(onBoard()).toEqual(["R1", "C1"]);
    await key("z");
    await key("z");
    expect(onBoard()).toEqual([]);
    await key("Z", { shiftKey: true });
    expect(onBoard()).toEqual(["R1"]);
    expect(scratch().parts.map((p: any) => p.part.id)).toEqual(["R1"]);
  });

  it("leaves Ctrl+Z to a text box", async () => {
    await mount(createElement(OpenLab), null);
    await palette("Resistor");
    await key("z", {}, page.querySelector(".editor input")!);
    expect(onBoard()).toEqual(["R1"]);
  });

  it("undoes a value, a rotation and a delete with its wires", async () => {
    sessionStorage.setItem("electroverse.open", JSON.stringify({
      parts: [
        { part: { id: "R1", type: "resistor", value: 1000 }, x: 40, y: 40, rotate: 0 },
        { part: { id: "R2", type: "resistor", value: 1000 }, x: 200, y: 40, rotate: 0 },
      ],
      wires: [{ from: { part: "R1", terminal: "b" }, to: { part: "R2", terminal: "a" } }],
      analysis: { type: "op" },
    }));
    await mount(createElement(OpenLab), null);
    const start = scratch();
    await act(async () => void page.querySelector('.react-flow__node[data-id="R1"]')!
      .dispatchEvent(new MouseEvent("click", { bubbles: true })));

    const input = page.querySelector<HTMLInputElement>(".editor input")!;
    const type = (text: string) => act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await type("47");
    await type("470");
    expect(scratch().parts[0].part.value).toBe(470);
    await press("Undo"); // one step for the typing
    expect(scratch()).toEqual(start);
    expect(page.querySelector<HTMLInputElement>(".editor input")!.value).toBe("1000");

    await press("Rotate");
    expect(scratch().parts[0].rotate).toBe(90);
    await press("Undo");
    expect(scratch()).toEqual(start);

    await press("Delete");
    await act(async () => new Promise((done) => setTimeout(done, 20)));
    expect(onBoard()).toEqual(["R2"]);
    expect(scratch().wires).toEqual([]);
    await press("Undo"); // part and wire come back together
    expect(scratch()).toEqual(start);

    await press("Clear");
    expect(onBoard()).toEqual([]);
    await press("Undo");
    expect(scratch()).toEqual(start);
  });

  it("asks a signed-out student to sign in to save, and keeps the board", async () => {
    const asked = server({ "POST /api/account/signin": () => [200, { user: USER }] });
    await mount(createElement(OpenLab), null);
    await palette("Resistor");
    await press("Save as project");
    expect(page.querySelector('[role="dialog"]')!.textContent).toContain("Your board stays as it is.");
    expect(onBoard()).toEqual(["R1"]);
    expect(asked).toEqual([]);
    await press("Cancel");
    // Even a reload brings it back.
    await unmount();
    await mount(createElement(OpenLab), null);
    expect(onBoard()).toEqual(["R1"]);
  });

  it("saves the board as a project and opens it", async () => {
    const asked = server({ "POST /api/projects": () => [201, { id: 7 }] });
    await mount(createElement(OpenLab));
    await palette("Ground");
    await press("Save as project");
    page.querySelector<HTMLInputElement>('[role="dialog"] input')!.value = "Mine";
    await act(async () => void page.querySelector('[role="dialog"] form')!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(asked).toEqual([["POST /api/projects", { name: "Mine", board: expect.objectContaining({
      parts: [expect.objectContaining({ part: { id: "GND1", type: "ground" } })],
      docs: { aim: "", parts: null, steps: "", theory: "", observations: "" },
    }) }]]);
    expect(window.location.hash).toBe("#/projects/7");
    expect(sessionStorage.getItem("electroverse.open")).toBeNull();
  });
});

const BOARD: ProjectBoard = {
  parts: [{ part: { id: "R1", type: "resistor", value: 1000 }, x: 40, y: 40, rotate: 0 }],
  wires: [], analysis: { type: "op" },
  docs: { aim: "Try it", parts: null, steps: "", theory: "", observations: "" },
};
const VIEW = {
  id: 3, name: "Bridge", branches: [{ id: 5, name: "main" }], versions: [],
  branch: { id: 5, name: "main", revision: 4, board: BOARD },
};

describe("a project", () => {
  const state = () => page.querySelector(".save-state")!.textContent;
  const wait = (ms: number) => act(async () => new Promise((done) => setTimeout(done, ms)));
  const aim = () => page.querySelector<HTMLTextAreaElement>('textarea[aria-labelledby="doc-aim"]')!;
  const write = (text: string) => act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(aim(), text);
    aim().dispatchEvent(new Event("input", { bubbles: true }));
  });

  it("opens without saving anything, then saves each change with its revision", async () => {
    const asked = server({
      "GET /api/projects/3": () => [200, VIEW],
      "PUT /api/projects/3/branches/5": (body) => [200, { revision: body.revision + 1 }],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    await wait(1000);
    expect(state()).toBe("Saved");
    expect(asked.map(([what]) => what)).toEqual(["GET /api/projects/3"]);
    expect(page.querySelector<HTMLTextAreaElement>('textarea[aria-labelledby="doc-parts"]')!.value).toBe("- R1: Resistor, 1 kΩ");

    await write("Measure the bridge");
    expect(state()).toBe("Saving…");
    await wait(1000);
    expect(state()).toBe("Saved");
    expect(asked[1]).toEqual(["PUT /api/projects/3/branches/5",
      { revision: 4, board: { ...BOARD, docs: { ...BOARD.docs, aim: "Measure the bridge" } } }]);

    await palette("Capacitor"); // the parts list follows the board
    expect(page.querySelector<HTMLTextAreaElement>('textarea[aria-labelledby="doc-parts"]')!.value).toContain("C1: Capacitor");
    await wait(1000);
    expect(asked[2][1].revision).toBe(5);
  });

  it("says when another tab got there first, sends nothing more and offers to reload", async () => {
    const newer = { ...VIEW, branch: { ...VIEW.branch, revision: 9, board: { ...BOARD, docs: { ...BOARD.docs, aim: "Theirs" } } } };
    const asked = server({
      "GET /api/projects/3": () => [200, VIEW],
      "PUT /api/projects/3/branches/5": () => [409, { detail: "changed" }],
      "GET /api/projects/3?branch=5": () => [200, newer],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    await write("Mine");
    await wait(1000);
    expect(state()).toContain("changed somewhere else");
    await write("Mine again");
    await wait(1000);
    expect(asked.filter(([what]) => what.startsWith("PUT"))).toHaveLength(1);
    await press("Reload");
    expect(aim().value).toBe("Theirs");
    expect(state()).toBe("Saved");
  });

  it("saves what is unsaved before a version, and names the revision", async () => {
    const asked = server({
      "GET /api/projects/3": () => [200, VIEW],
      "PUT /api/projects/3/branches/5": (body) => [200, { revision: body.revision + 1 }],
      "POST /api/projects/3/versions": () => [201, {
        ...VIEW, versions: [{ id: 1, name: "First", note: "", branch: 5, created_at: 0 }],
      }],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    await write("Unsaved");
    page.querySelector<HTMLInputElement>('.save-version input[name="name"]')!.value = "First";
    await act(async () => void page.querySelector(".save-version")!
      .dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
    expect(asked.map(([what]) => what)).toEqual(["GET /api/projects/3", "PUT /api/projects/3/branches/5", "POST /api/projects/3/versions"]);
    expect(asked[2][1]).toEqual({ branch: 5, revision: 5, name: "First", note: "" });
    expect(page.querySelector(".version-list")!.textContent).toContain("First");
    expect(aim().value).toBe("Unsaved");
  });

  it("switches to the branch that is chosen", async () => {
    const two = { ...VIEW, branches: [{ id: 5, name: "main" }, { id: 6, name: "other" }] };
    const asked = server({
      "GET /api/projects/3": () => [200, two],
      "PATCH /api/projects/3": (body) => [200, { ...two, branch: { ...two.branch, id: body.branch, name: "other" } }],
    });
    await mount(createElement(ProjectPage, { id: 3 }));
    const select = page.querySelector<HTMLSelectElement>(".versions select")!;
    await act(async () => {
      select.value = "6";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(asked.at(-1)).toEqual(["PATCH /api/projects/3", { branch: 6 }]);
    expect(page.querySelector("h1")!.textContent).toBe("Bridge (other)");
  });

  it("answers for someone else's project as for none", async () => {
    server({});
    await mount(createElement(ProjectPage, { id: 99 }));
    await wait(10);
    expect(page.textContent).toContain("This project does not exist, or is not yours.");
  });
});

describe("the box over the page", () => {
  it("keeps the Tab key, both ways round", async () => {
    await mount(createElement(OpenLab), null);
    await press("Save as project");
    const dialog = page.querySelector('[role="dialog"]')!;
    const tab = (shiftKey = false) => act(async () => void document.activeElement!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey, bubbles: true, cancelable: true })));
    const first = document.activeElement;
    expect(dialog.contains(first)).toBe(true);
    await tab(true); // back from the first is the last
    expect(document.activeElement!.textContent).toBe("Cancel");
    await tab();
    expect(document.activeElement).toBe(first);
    // Even from outside it, after a click on the page behind, say.
    (document.activeElement as HTMLElement).blur();
    await tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});

describe("documentation", () => {
  it("draws Markdown and leaves raw HTML out", async () => {
    await mount(createElement(Preview, { text: '# Aim\n\n**bold** <img src=x onerror=alert(1)> <script>x()</script>\n\n[go](javascript:alert(1))' }));
    expect(page.querySelector("strong")!.textContent).toBe("bold");
    expect(page.querySelector("img, script")).toBeNull();
    expect(page.querySelector("a")!.getAttribute("href")).toBe("");
  });

  it("shows an image as a link, and never loads it", async () => {
    await mount(createElement(Preview, { text: [
      "![the board](https://elsewhere.example/a.png)", "![](http://elsewhere.example/b.png)", "![odd](data:image/png;base64,AAAA)",
      "[![inside](https://elsewhere.example/c.png)](https://example.org/)", "![ref][r]", "$\\includegraphics{https://elsewhere.example/d.png}$",
      "", "[r]: https://elsewhere.example/e.png", ].join("\n\n") }));
    expect(page.querySelector("img, image, picture, video, audio, iframe, object, embed, [style*='url'], [srcset]")).toBeNull();
    const links = [...page.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href"), a.rel]);
    expect(links).toEqual([
      ["Image: the board", "https://elsewhere.example/a.png", "noopener noreferrer"],
      ["Image: http://elsewhere.example/b.png", "http://elsewhere.example/b.png", "noopener noreferrer"],
      ["Image: odd", "", ""],
      ["Image: inside", "https://example.org/", "noopener noreferrer"],
      ["Image: ref", "https://elsewhere.example/e.png", "noopener noreferrer"],
    ]);
    expect(page.querySelector("a a")).toBeNull();
  });

  it("follows http, https and mailto, and no other kind of address", () => {
    for (const url of ["https://example.org/", "http://example.org/", "HTTPS://example.org/", "mailto:a@example.org", "#fn-1", "/#/about", "//example.org/x"])
      expect(safeAddress(url), url).toBe(url);
    for (const url of ["javascript:alert(1)", "JaVaScript:alert(1)", "java\nscript:alert(1)", " javascript:alert(1)", "data:text/html,x", "vbscript:x",
      "file:///etc/passwd", "ftp://example.org/", "tel:123", "irc://example.org", "xmpp:a@example.org", "blob:http://x/1", "http://["])
      expect(safeAddress(url), url).toBe("");
  });

  it("opens ordinary links in a tab of their own, and leaves unsafe ones dead", async () => {
    await mount(createElement(Preview, { text: "[site](https://example.org/a) [bad](javascript:alert(1))" }));
    const [site, bad] = page.querySelectorAll("a");
    expect([site.target, site.rel, site.getAttribute("href")]).toEqual(["_blank", "noopener noreferrer", "https://example.org/a"]);
    expect([bad.getAttribute("href"), bad.target]).toEqual(["", ""]);
    for (const type of ["click", "auxclick"]) {
      const event = new MouseEvent(type, { bubbles: true, cancelable: true, button: type === "auxclick" ? 1 : 0 });
      bad.dispatchEvent(event);
      expect(event.defaultPrevented, type).toBe(true);
    }
  });

  it("scrolls to a footnote and back in its own field, and leaves the address alone", async () => {
    window.location.hash = "#/projects/3";
    const scrolled: Element[] = [];
    Element.prototype.scrollIntoView = function () { scrolled.push(this); };
    vi.stubGlobal("CSS", { escape: (id: string) => id.replace(/["\\]/g, "\\$&") });
    // Two fields, whose footnotes have the same ids.
    const field = (text: string) => createElement("div", { className: "preview-text", key: text }, createElement(Preview, { text }));
    await mount(createElement("div", { className: "docs" }, [field("One[^1]\n\n[^1]: first"), field("Two[^1] and [none](#nowhere)\n\n[^1]: second")]));
    const second = page.querySelectorAll(".preview-text")[1];
    const click = (link: Element) => {
      const event = new MouseEvent("click", { bubbles: true, cancelable: true });
      link.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
    };
    const [ref, none, back] = second.querySelectorAll("a");
    expect(ref.getAttribute("target")).toBeNull();
    click(ref);
    expect(scrolled).toEqual([second.querySelector("li")]);
    click(back);
    expect(scrolled[1]).toBe(ref);
    click(none);
    expect(scrolled).toHaveLength(2);
    expect(window.location.hash).toBe("#/projects/3");
  });

  it("limits each field to 5000 characters", async () => {
    await mount(createElement(Documentation, { docs: BOARD.docs, board: "", onChange: () => {} }));
    expect([...page.querySelectorAll("textarea")].map((t) => t.maxLength)).toEqual([5000, 5000, 5000, 5000, 5000]);
  });
});
