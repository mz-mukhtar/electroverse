// @vitest-environment jsdom
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { User } from "../src/core/account";
import { About } from "../src/ui/about/About";
import { AccountPage, SignInPage, SignUpPage } from "../src/ui/account/AccountPages";
import { App } from "../src/ui/App";
import { LABS } from "../src/ui/catalogue";
import { ExperimentPage } from "../src/ui/experiment/ExperimentPage";
import { parseRoute } from "../src/ui/route";
import { ExplainContext, SessionContext } from "../src/ui/session";
import { TopBar } from "../src/ui/TopBar";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const USER = { name: "Abebe Bikila", email: "abebe@example.com" };

const as = (user: User | null | undefined, element: ReactNode, setUser: (u: User | null) => void = () => {}) =>
  createElement(SessionContext.Provider, { value: { user, setUser } }, element);
const html = (user: User | null | undefined, element: ReactNode) => renderToStaticMarkup(as(user, element));
const explaining = (element: ReactNode) => renderToStaticMarkup(createElement(ExplainContext.Provider, { value: true }, element));

let root: Root | undefined;
let page: HTMLElement;

async function mount(element: ReactNode) {
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  await act(async () => root!.render(element));
}

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  window.location.hash = "";
  localStorage.clear();
  vi.unstubAllGlobals();
});

/** A stand-in server: what each address answers, and what was asked of it. */
function server(answers: Record<string, [number, object]>) {
  const asked: [string, unknown][] = [];
  vi.stubGlobal("fetch", async (url: string, request?: RequestInit) => {
    asked.push([url, request?.body ? JSON.parse(request.body as string) : undefined]);
    const [status, body] = answers[url] ?? [404, {}];
    return new Response(JSON.stringify(body), { status });
  });
  return asked;
}

async function submit(fields: Record<string, string>) {
  for (const [name, value] of Object.entries(fields)) page.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value = value;
  await act(async () => void page.querySelector("form")!.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
}

it("has addresses for signing in, signing up and the account", () => {
  for (const name of ["signin", "signup", "account"]) expect(parseRoute(`#/${name}`, false)).toEqual({ page: name });
});

describe("top bar", () => {
  const bar = (user: User | null | undefined) => html(user, createElement(TopBar, { page: "home" }));

  it("shows the name of who is signed in, leading to the account", () => {
    expect(bar(USER)).toContain('href="#/account" title="Your account">Abebe Bikila</a>');
    expect(bar(USER)).not.toContain("Sign in");
  });

  it("offers to sign in when nobody is", () => {
    expect(bar(null)).toContain('<a href="#/signin">Sign in</a>');
  });

  it("says neither before the server has answered", () => {
    expect(bar(undefined)).not.toMatch(/Sign in|#\/account/);
  });
});

describe("account pages", () => {
  it("ask for a name, an email and a password of 8 or more", () => {
    const form = html(null, createElement(SignUpPage));
    for (const name of ["name", "email", "password"]) expect(form).toContain(`name="${name}"`);
    expect(form).toMatch(/type="password" required="" maxLength="256" minLength="8" autoComplete="new-password"/i);
  });

  it("lead to each other", () => {
    expect(html(null, createElement(SignInPage))).toContain('href="#/signup"');
    expect(html(null, createElement(SignUpPage))).toContain('href="#/signin"');
  });

  it("ask a signed-out visitor to sign in before showing an account", () => {
    expect(html(null, createElement(AccountPage))).toContain("<h1>Sign in</h1>");
    const mine = html(USER, createElement(AccountPage));
    for (const text of ["abebe@example.com", ">Sign out</button>", 'name="current"', 'name="new"'])
      expect(mine).toContain(text);
  });

  it("sends what was typed and remembers who came back", async () => {
    const asked = server({ "/api/account/signin": [200, { user: USER }] });
    const setUser = vi.fn();
    await mount(as(null, createElement(SignInPage), setUser));
    await submit({ email: "abebe@example.com", password: "correct horse" });
    expect(asked).toEqual([["/api/account/signin", { email: "abebe@example.com", password: "correct horse" }]]);
    expect(setUser).toHaveBeenCalledWith(USER);
    expect(window.location.hash).toBe("#/");
  });

  it("shows what the server refused", async () => {
    server({ "/api/account/signin": [401, { detail: "Wrong email or password." }] });
    const setUser = vi.fn();
    await mount(as(null, createElement(SignInPage), setUser));
    await submit({ email: "abebe@example.com", password: "nope nope" });
    expect(page.querySelector('[role="alert"]')!.textContent).toBe("Wrong email or password.");
    expect(setUser).not.toHaveBeenCalled();
  });

  it("changes the password", async () => {
    const asked = server({ "/api/account/password": [200, { user: USER }] });
    await mount(as(USER, createElement(AccountPage)));
    await submit({ current: "correct horse", new: "battery staple" });
    expect(asked).toEqual([["/api/account/password", { current: "correct horse", new: "battery staple" }]]);
    expect(page.querySelector('[role="status"]')!.textContent).toContain("Your password is changed.");
  });

  it("forgets a session the server has ended", async () => {
    server({ "/api/account/password": [401, { detail: "Sign in first." }] });
    const setUser = vi.fn();
    await mount(as(USER, createElement(AccountPage), setUser));
    await submit({ current: "correct horse", new: "battery staple" });
    expect(setUser).toHaveBeenCalledWith(null);
  });
});

describe("the whole app", () => {
  const start = async (answers: Record<string, [number, object]>) => {
    localStorage.setItem("electroverse.tour", "seen");
    server(answers);
    window.location.hash = "#/about";
    await mount(createElement(App));
  };

  it("shows the name from the server, and Explain only when it is on", async () => {
    await start({ "/api/account/me": [200, { user: USER }], "/api/features": [200, { explain: true }] });
    expect(page.querySelector(".topbar .who")!.textContent).toBe("Abebe Bikila");
    expect(page.textContent).toContain("Gemini");
  });

  it("works with a server that does not answer", async () => {
    await start({});
    expect(page.querySelector('.topbar a[href="#/signin"]')).not.toBeNull();
    expect(page.querySelector("h1")!.textContent).toBe("About ElectroVerse");
    expect(page.textContent).not.toContain("Gemini");
  });
});

describe("Explain", () => {
  const bench = createElement(ExperimentPage, {
    lab: LABS.find((l) => l.id === "lab1")!, experiment: "lab1-1", tab: "experiment", preview: false,
  });

  it("has a tab on the bench only when it is on", () => {
    expect(renderToStaticMarkup(bench)).not.toContain(">Explain</button>");
    expect(explaining(bench)).toContain(">Explain</button>");
  });

  it("is in the About page only when it is on", () => {
    const off = renderToStaticMarkup(createElement(About));
    expect(off).not.toMatch(/Gemini|Explain|AI explanations/);
    expect(off).toContain("Everything but saving a project works without an account.");
    const on = explaining(createElement(About));
    expect(on).toContain("Google&#x27;s Gemini, only when you ask.");
    expect(on).toContain("AI explanations can be wrong.");
  });
});
