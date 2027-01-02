// Printing: what the specs that press "Print or save as PDF" share.
import { mkdirSync, writeFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import type { Page } from "@playwright/test";
import { button, tab } from "./bench";
import { expect, test } from "./test";

/** Headless browsers have no print dialogue: count the times it would have opened. */
export const watchPrint = (page: Page) => page.addInitScript(() => {
  (window as any).printed = 0;
  window.print = () => { (window as any).printed++; };
});

export async function print(page: Page) {
  const before = await page.evaluate(() => (window as any).printed);
  await tab(page, "Readings");
  await button(page, "Print or save as PDF").click();
  await expect.poll(() => page.evaluate(() => (window as any).printed)).toBe(before + 1);
}

/** The PDF, and what is drawn in it: its page boxes, and how many lines its pages have. */
export async function pdfOf(page: Page, name: string) {
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  mkdirSync("e2e/screenshots", { recursive: true });
  writeFileSync(`e2e/screenshots/${name}-${test.info().project.name}.pdf`, pdf);
  const text = pdf.toString("latin1");
  let lines = 0;
  for (const m of text.matchAll(/stream\r?\n/g)) {
    const start = m.index + m[0].length;
    try {
      lines += (inflateSync(pdf.subarray(start, text.indexOf("endstream", start))).toString("latin1").match(/^-?[\d.]+ -?[\d.]+ l$/gm) ?? []).length;
    } catch {
      // A font or an image that is packed otherwise.
    }
  }
  return { boxes: [...text.matchAll(/\/MediaBox\s*\[([^\]]+)\]/g)].map((m) => m[1].trim().split(/\s+/).map(Number)), lines };
}

const A4 = [0, 0, 595, 842];
export const isA4 = (boxes: number[][]) => {
  expect(boxes.length).toBeGreaterThan(0);
  for (const box of boxes) box.forEach((v, i) => expect(Math.abs(v - A4[i])).toBeLessThan(1.5));
};

/** A report that is not a circuit bench's, as laid out for paper: its text, and that nothing but it is there. */
export async function onReport(page: Page) {
  const size = page.viewportSize()!;
  await page.emulateMedia({ media: "print" });
  await page.setViewportSize({ width: 680, height: 1000 }); // 180 mm
  const found = await page.evaluate(() => {
    const seen = (el: Element) => { const b = el.getBoundingClientRect(); return b.width > 0 && b.height > 0 && getComputedStyle(el).visibility === "visible"; };
    const paper = document.querySelector<HTMLElement>(".paper")!;
    return {
      // Anything of the page round the report. The logic drawing has switches of its own.
      controls: [...document.querySelectorAll("button, select, input, textarea, nav, header, [role=tab], .palette")]
        .filter((el) => !el.closest(".logic-picture") && seen(el)).map((el) => el.outerHTML.slice(0, 80)),
      text: paper.innerText,
      drawings: [...paper.querySelectorAll("svg")].filter(seen).length,
      wide: [...paper.querySelectorAll("*")].filter((el) => !el.closest("svg") && el.getBoundingClientRect().right > 681).map((el) => el.outerHTML.slice(0, 80)),
    };
  });
  await page.emulateMedia({ media: null });
  await page.setViewportSize(size);
  expect(found.controls).toEqual([]);
  expect(found.wide).toEqual([]);
  return found;
}
