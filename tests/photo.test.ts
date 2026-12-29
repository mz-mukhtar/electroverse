// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { Components } from "../src/ui/parts/Components";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it("says only that a missing photo is coming", async () => {
  const root = document.body.appendChild(document.createElement("div"));
  await act(async () => createRoot(root).render(createElement(Components, { item: "power-supply" })));
  const photo = root.querySelector(".photo")!;
  await act(async () => void photo.querySelector("img")!.dispatchEvent(new Event("error")));
  expect(photo.textContent).toBe("Photo coming soon");
  expect(root.querySelector("h1")!.textContent).toBe("DC power supply");
  expect(root.innerHTML).not.toContain("dc power supply");
});
