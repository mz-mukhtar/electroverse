// More than one person at once, for what one of them does and another sees.
import type { Browser, BrowserContext, Page } from "@playwright/test";
import { BASE } from "./stack";
import { expect, newAccount, signUp } from "./test";

/** A window of someone else's, of the same kind as this one, signed in if they have a name. */
export async function another(browser: Browser, page: Page, attach: (context: BrowserContext) => void, name?: string): Promise<Page> {
  const { userAgent, touch } = await page.evaluate(() => ({ userAgent: navigator.userAgent, touch: navigator.maxTouchPoints > 0 }));
  const context = await browser.newContext({ baseURL: BASE, viewport: page.viewportSize(), userAgent, hasTouch: touch, isMobile: touch });
  attach(context);
  const other = await context.newPage();
  if (name) await signUp(other, newAccount(name));
  return other;
}

export const saveVersion = async (page: Page, project: { id: number; branch: { id: number } }, name: string): Promise<number> => {
  const made = await page.context().request.post(`/api/projects/${project.id}/versions`, { data: { branch: project.branch.id, name } });
  expect(made.status()).toBe(201);
  return (await made.json()).versions[0].id;
};
