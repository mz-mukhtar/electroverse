// Mounting a page with a stand-in server, for the tests of the pages.
import { act, createElement, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { vi } from "vitest";
import type { User } from "../src/core/account";
import { SessionContext } from "../src/ui/session";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// What React Flow asks of a browser and jsdom does not have.
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
globalThis.DOMMatrixReadOnly = class { m22 = 1; } as unknown as typeof DOMMatrixReadOnly;

export const USER: User = { name: "Abebe", email: "abebe@example.com" };
let root: Root | undefined;
export let page: HTMLElement;

export const settle = () => act(async () => new Promise((done) => setTimeout(done, 20)));

export async function mount(element: ReactNode, user: User | null = USER) {
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
  await act(async () => root!.render(createElement(SessionContext.Provider, { value: { user, setUser: () => {} } }, element)));
  await settle();
}

export async function unmount() {
  await act(async () => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
  vi.unstubAllGlobals();
  sessionStorage.clear();
  window.location.hash = "";
}

/** Answers by "METHOD address"; what was asked is kept. */
export function server(answers: Record<string, (body: any) => [number, unknown]>) {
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

export const button = (name: string) =>
  [...page.querySelectorAll("button")].find((b) => b.textContent!.trim() === name || b.getAttribute("aria-label") === name)!;
export const press = async (name: string) => {
  await act(async () => void button(name).click());
  await settle();
};
export async function submit(fields: Record<string, string>, form: HTMLFormElement = page.querySelector("form")!) {
  for (const [name, value] of Object.entries(fields)) form.querySelector<HTMLInputElement>(`[name="${name}"]`)!.value = value;
  await act(async () => void form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
  await settle();
}
