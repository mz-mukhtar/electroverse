// @vitest-environment jsdom
import counter from "../src/content/parts/counter.md?raw";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import credits from "virtual:photo-credits";
import { Components } from "../src/ui/parts/Components";
import { creditsFor } from "../src/ui/parts/credits";
import { ITEMS } from "../src/ui/parts/list";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Left mounted, a page can still be working after its window has gone.
const roots: Root[] = [];
function mounted(element: HTMLElement) {
  const root = createRoot(element);
  roots.push(root);
  return root;
}
afterEach(() => act(async () => roots.splice(0).forEach((r) => r.unmount())));

it("says only that a missing photo is coming", async () => {
  const root = document.body.appendChild(document.createElement("div"));
  await act(async () => mounted(root).render(createElement(Components, { item: "power-supply" })));
  const photo = root.querySelector(".photo")!;
  await act(async () => void photo.querySelector("img")!.dispatchEvent(new Event("error")));
  expect(photo.textContent).toBe("Photo coming soon");
  expect(root.querySelector("h1")!.textContent).toBe("DC power supply");
  expect(root.innerHTML).not.toContain("dc power supply");
});

it("draws the 4029 while there is no photo of it, and says it is a drawing", async () => {
  const root = document.body.appendChild(document.createElement("div"));
  await act(async () => mounted(root).render(createElement(Components, { item: "counter" })));
  await act(async () => void root.querySelector(".photo img")!.dispatchEvent(new Event("error")));
  const photo = root.querySelector(".photo")!;
  expect(photo.querySelector("figcaption")!.textContent).toContain("A drawing, not a photo");
  expect(photo.textContent).not.toContain("coming soon");
  // Each pin beside the name the page's table gives it.
  const names = [...photo.querySelectorAll("g text")].map((t) => t.textContent!);
  const rows = [...counter.matchAll(/^\| (\d+) \| (.+?) \| (\d+) \| (.+?) \|$/gm)].flatMap(([, a, x, b, y]) => [[a, x], [b, y]]);
  expect(rows).toHaveLength(16);
  const plain = (text: string) => text.replace(/ \((1|0|active low)\)/g, "").toLowerCase();
  for (const [pin, name] of rows) expect(plain(name), pin).toBe(names[Number(pin) - 1].toLowerCase());
});

const LIST = `# Photo credits
| File | Author | Licence | Source | Fingerprint |
|---|---|---|---|---|
| resistor.jpg | Somebody | [CC BY 3.0](https://example.org/by) | [Wikimedia Commons](https://example.org/r) | abc123 |
| diode.jpg | Someone Else | Public domain | [Wikimedia Commons](https://example.org/d) | def456 |
`;

it("credits a photo only while it is the downloaded one", () => {
  const all = creditsFor(LIST, { "resistor.jpg": "abc123ffff", "diode.jpg": "def456ffff" });
  expect(all.resistor).toEqual({ author: "Somebody", licence: "CC BY 3.0", licenceUrl: "https://example.org/by", source: "https://example.org/r" });
  expect(all.diode.licenceUrl).toBeUndefined();
  // The student's own photo in the resistor's place, and no diode photo at all.
  expect(creditsFor(LIST, { "resistor.jpg": "999999" })).toEqual({});
});

it("shows the credit under each downloaded photo", async () => {
  // Fewer are left each time a photo is replaced with one of our own.
  for (const id of Object.keys(credits)) expect(ITEMS.map((i) => i.id)).toContain(id);
  for (const { licence, author } of Object.values(credits)) {
    expect(licence).toMatch(/^(CC0|Public domain|CC BY(-SA)? \d\.\d)$/);
    expect(author).not.toBe("");
  }
  for (const { id } of ITEMS) {
    const html = renderToStaticMarkup(createElement(Components, { item: id }));
    if (credits[id]) expect(html).toContain(`Photo: ${credits[id].author}`);
    else expect(html).not.toContain("Wikimedia Commons");
  }
});
