// @vitest-environment jsdom
// The board to build on: its tray, its check, and what it keeps.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import divider from "../src/labs/divider";

let root: Root;
const buttons = (selector = "button") => [...document.querySelectorAll<HTMLButtonElement>(selector)];
const press = (text: string) => act(async () => buttons().find((b) => b.textContent!.trim() === text)!.click());
const tray = () => buttons(".tray button").map((b) => b.textContent);
const nodes = () => [...document.querySelectorAll(".react-flow__node")].map((n) => n.getAttribute("data-id"));

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
  vi.stubGlobal("DOMMatrixReadOnly", class { m22 = 1; });
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById("root")!);
  await act(async () => root.render(createElement(divider.View, { selected: "voltage-divider", tab: "experiment" })));
});

afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

it("moves a part from the tray to the board and back", async () => {
  expect(tray()).toEqual(["V1 5 V", "R1 1 kΩ", "R2 1 kΩ", "Ground"]);
  expect(nodes()).toEqual([]);
  await act(async () => buttons(".tray button")[1].click());
  expect(tray()).toEqual(["V1 5 V", "R2 1 kΩ", "Ground"]);
  expect(nodes()).toEqual(["R1"]);
  await press("Delete");
  expect(tray()).toEqual(["V1 5 V", "R1 1 kΩ", "R2 1 kΩ", "Ground"]);
  expect(nodes()).toEqual([]);
});

it("says what is wrong, and that the answer is old once the board changes", async () => {
  await press("Check my circuit");
  const report = () => document.querySelector(".report")!.textContent!;
  expect(report()).toContain("Not right yet.");
  expect(report()).toContain("V1, R1 and R2 are still in the tray.");
  expect(report()).not.toContain("Check it again");
  await act(async () => buttons(".tray button")[0].click());
  expect(report()).toContain("Check it again");
});

it("keeps the board while the circuit is shown", async () => {
  for (let i = 0; i < 3; i++) await act(async () => buttons(".tray button")[0].click());
  expect(nodes()).toEqual(["V1", "R1", "R2"]);
  await press("Show circuit");
  expect(nodes()).toHaveLength(4);
  expect(buttons().some((b) => b.textContent === "Check my circuit")).toBe(false);
  await press("Build it yourself");
  expect(nodes()).toEqual(["V1", "R1", "R2"]);
  expect(tray()).toEqual(["Ground"]);
});

it("keeps the expected readings back from a run whose circuit has not passed the check", async () => {
  const op = { type: "op", nodes: {}, terminals: { "V1.+": 5, "V1.-": 0, "R1.a": 5, "R1.b": 2.5, "R2.a": 2.5, "R2.b": 0 },
               currents: { "V1.+": -0.0025, "R1.a": 0.0025, "R2.a": 0.0025 } };
  vi.stubGlobal("fetch", async () => new Response(JSON.stringify(op), { headers: { "Content-Type": "application/json" } }));
  const readings = () => document.querySelector("#panel-readings")!.textContent!;
  await act(async () => buttons(".tray button")[0].click());
  await press("Run circuit");
  expect(readings()).toContain("V1: 5 V");
  expect(readings()).not.toContain("Expected readings (calculated)");
  // Shown, one run is enough.
  await press("Show circuit");
  expect(readings()).not.toContain("Expected readings (calculated)");
  await press("Run circuit");
  expect(readings()).toContain("Expected readings (calculated)");
  await press("Build it yourself");
  expect(readings()).not.toContain("Expected readings (calculated)");
});
