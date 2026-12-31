// @vitest-environment jsdom
// Reporting, the admin page, and a chat in which a message is hidden.
import { act, createElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ChatEvent, LiveBoard } from "../src/core/live";
import type { ChatMessage } from "../src/core/projects";
import { AdminPage } from "../src/ui/admin/AdminPage";
import { Chat, useChat } from "../src/ui/projects/Chat";
import { ReportButton } from "../src/ui/projects/Report";
import { isWorkPage, parseRoute } from "../src/ui/route";
import { button, mount, page, press, server, settle, submit, unmount } from "./pageKit";

afterEach(unmount);

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;

it("has addresses for the admin pages, and the guide stays off them", () => {
  expect(parseRoute("#/admin", false)).toEqual({ page: "admin" });
  expect(parseRoute("#/admin/projects/4", false)).toEqual({ page: "admin", project: 4 });
  expect(isWorkPage({ page: "admin" })).toBe(true);
});

describe("reporting", () => {
  it("asks for a reason, and says when it is sent or refused", async () => {
    const sent: string[] = [];
    await mount(createElement(ReportButton, { what: "this project", send: async (reason) => { sent.push(reason); } }));
    await press("Report");
    expect(dialog().textContent).toContain("An admin sees your name");
    await submit({ reason: "Rude" }, dialog().querySelector("form")!);
    expect(sent).toEqual(["Rude"]);
    expect(dialog().textContent).toContain("Thank you");
  });

  it("asks a visitor to sign in", async () => {
    await mount(createElement(ReportButton, { what: "this project", send: async () => {} }), null);
    await press("Report");
    expect(dialog().textContent).toContain("Sign in to report");
    expect(dialog().querySelector('[name="reason"]')).toBeNull();
  });
});

describe("the admin page", () => {
  const OVERVIEW = {
    reports: [
      { kind: "project", id: 4, title: "Bridge", public: true, hidden: false, reports: [{ by: "Sara", reason: "Copied", at: 1 }] },
      { kind: "message", id: 9, title: "Message by Dawit", reports: [{ by: "Abebe", reason: "Rude", at: 1 }],
        around: [{ id: 8, by: "Abebe", text: "Hello", created_at: 1 }, { id: 9, by: "Dawit", text: "Something rude", created_at: 1 }] },
    ],
    hidden: [{ kind: "project", id: 5, title: "Old", hidden_at: 1 }],
    log: [{ at: 1, admin: "Admin", action: "hide", kind: "project", item: 5, title: "Old" }],
  };

  it("shows what was reported, and hides, dismisses and shows again", async () => {
    const asked = server({
      "GET /api/admin": () => [200, OVERVIEW],
      "POST /api/admin/projects/4": () => [200, {}], "POST /api/admin/messages/9": () => [200, {}], "POST /api/admin/projects/5": () => [200, {}],
    });
    await mount(createElement(AdminPage));
    const [project, message] = page.querySelectorAll('[aria-label="Open reports"] .reports > li');
    expect(project.querySelector("a")!.getAttribute("href")).toBe("#/admin/projects/4");
    expect(message.querySelector(".reported")!.textContent).toContain("Something rude");
    expect(page.textContent).toContain("Admin hid “Old”");
    const click = async (within: Element, name: string) => {
      await act(async () => [...within.querySelectorAll("button")].find((b) => b.textContent === name)!.click());
      await settle();
    };
    await click(project, "Dismiss");
    await click(page.querySelectorAll('[aria-label="Open reports"] .reports > li')[1], "Hide");
    await press("Unhide");
    expect(asked.filter(([what]) => what.startsWith("POST"))).toEqual([
      ["POST /api/admin/projects/4", { action: "dismiss" }], ["POST /api/admin/messages/9", { action: "hide" }], ["POST /api/admin/projects/5", { action: "unhide" }]]);
  });

  it("is no page at all for others", async () => {
    server({});
    await mount(createElement(AdminPage), null);
    expect(page.textContent).toBe("There is no page at this address.");
  });
});

describe("a hidden message", () => {
  const said = (id: number, text: string, more = {}): ChatMessage => ({ id, user: 2, by: "Sara", text, created_at: 1, hidden: false, ...more });

  it("changes in an open chat, also when the page with the old text arrives after the news", async () => {
    let tell: (event: ChatEvent) => void = () => {};
    const live = { state: { people: [{ id: 1, user: 1 }], you: 1 }, onChat: (l: typeof tell) => { tell = l; return () => {}; } } as unknown as LiveBoard;
    let answer: () => void = () => {};
    const messages = { messages: [said(7, "Rude"), said(8, "Fine")], older: false, unread: 0 };
    vi.stubGlobal("fetch", () => new Promise((done) => { answer = () => done(new Response(JSON.stringify(messages))); }));
    let unread = -1;
    const Page = () => {
      const chat = useChat(3, live, true, false);
      unread = chat.unread;
      return createElement(Chat, { chat, owner: false });
    };
    await mount(createElement(Page)); // the chat is asked for, and not there yet
    await act(async () => tell({ type: "rechat", message: said(7, "", { hidden: true }) }));
    answer();
    await settle();
    const texts = () => [...page.querySelectorAll("article p")].map((p) => p.textContent);
    expect(texts()).toEqual(["Hidden by an admin", "Fine"]);
    expect(button("Report the message by Sara: Fine")).toBeDefined();
    expect(page.querySelectorAll('[aria-label^="Report"]')).toHaveLength(1);
    await act(async () => tell({ type: "rechat", message: said(8, "", { hidden: true }) }));
    await act(async () => tell({ type: "rechat", message: said(7, "Rude") }));
    expect(texts()).toEqual(["Rude", "Hidden by an admin"]);
    expect(unread).toBe(0);
  });
});
