// The fixtures every test uses. A test fails on any console error, page error
// or failed request that it did not say it expected.
import { test as base, expect, type BrowserContext, type Page } from "@playwright/test";
import { restart } from "./stack";

export { expect };

export interface Account {
  name: string;
  email: string;
  password: string;
}

interface Problem {
  text: string;
  url: string;
  status?: number;
}

export interface Watch {
  /** A refusal the test is after: this status from an address holding `path`. */
  refused: (status: number, path: string) => void;
  /** Any other problem it expects, by its text. */
  allow: (text: RegExp) => void;
  attach: (context: BrowserContext) => void;
}

/** Cancelled because the page was left, which is not a failure. Never an API call. */
const cancelled = /ERR_ABORTED|NS_BINDING_ABORTED|NS_ERROR_ABORT|cancelled|Load request cancelled/i;

let serial = 0;
export const unique = (what: string) => `${what}-${Date.now().toString(36)}-${++serial}`;

export const newAccount = (name = "Test Student"): Account =>
  ({ name, email: `${unique("student")}@example.com`, password: "test-password-1" });

export async function signUp(page: Page, account = newAccount()): Promise<Account> {
  const response = await page.context().request.post("/api/account/signup", { data: account });
  expect(response.status(), await response.text()).toBe(201);
  return account;
}

interface Fixtures {
  watch: Watch;
  /** Set false in a test of the guide itself, so that it starts as for a first visit. */
  tourSeen: boolean;
  phone: boolean;
  /** A new account, signed in on this page. */
  account: Account;
}

export const test = base.extend<Fixtures, { freshServer: void }>({
  // Once for each browser: the rate limits are kept in memory.
  freshServer: [async ({}, use) => {
    await restart();
    await use();
  }, { scope: "worker", auto: true, timeout: 120_000 }],

  tourSeen: [true, { option: true }],

  watch: [async ({ context, tourSeen }, use) => {
    const problems: Problem[] = [];
    const statuses: { status: number; path: string }[] = [];
    const texts: RegExp[] = [];
    // A blank start page has no storage to write to.
    const seen = () => { try { localStorage.setItem("electroverse.tour", "seen"); } catch {} };
    const attach = (c: BrowserContext) => {
      c.on("console", (m) => {
        if (m.type() !== "error") return;
        const status = /status of (\d{3})/.exec(m.text())?.[1];
        problems.push({ text: `console: ${m.text()}`, url: m.location().url, status: status ? Number(status) : undefined });
      });
      c.on("weberror", (e) => problems.push({ text: `page error: ${e.error().message}`, url: e.page()?.url() ?? "" }));
      c.on("requestfailed", (r) => {
        const why = r.failure()?.errorText ?? "";
        if (cancelled.test(why) && !new URL(r.url()).pathname.startsWith("/api/")) return;
        problems.push({ text: `request failed: ${r.method()} ${why}`, url: r.url() });
      });
      c.on("response", (r) => {
        if (r.status() >= 400) problems.push({ text: `${r.status()} ${r.request().method()}`, url: r.url(), status: r.status() });
      });
    };
    attach(context);
    if (tourSeen) await context.addInitScript(seen);
    await use({
      refused: (status, path) => statuses.push({ status, path }),
      allow: (text) => texts.push(text),
      attach: (c) => {
        attach(c);
        if (tourSeen) void c.addInitScript(seen);
      },
    });
    const unexpected = problems
      .filter((p) => !statuses.some((s) => p.status === s.status && p.url.includes(s.path)) && !texts.some((t) => t.test(p.text)))
      .map((p) => `${p.text} ${p.url}`);
    expect(unexpected, "console errors and failed requests").toEqual([]);
  }, { auto: true }],

  phone: async ({}, use, info) => use(info.project.name === "phone"),

  account: async ({ page }, use) => use(await signUp(page)),
});
