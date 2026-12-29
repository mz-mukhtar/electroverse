import { expect, it } from "vitest";

const sheets = import.meta.glob("../src/**/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
const COLOURS = {
  background: "#f6f7f9", surface: "#ffffff", text: "#1b2230", muted: "#566072",
  accent: "#1a5fbf", success: "#05603a", warning: "#8a5a00", error: "#a40000",
};
const main = sheets["../src/ui/style.css"];

it("has one light theme", () => {
  expect(Object.keys(sheets).length).toBeGreaterThan(4);
  expect(main).toContain("color-scheme: light;");
  for (const [path, css] of Object.entries(sheets)) {
    expect(css, path).not.toContain("light-dark(");
    expect(css, path).not.toMatch(/color-scheme:[^;]*dark|prefers-color-scheme/);
  }
});

it("defines each colour once, as a variable", () => {
  for (const [name, value] of Object.entries(COLOURS)) {
    expect(main).toContain(`--${name}: ${value};`);
    const uses = Object.values(sheets).join("\n").split(value).length - 1;
    expect(uses, value).toBe(1);
  }
});

it("keeps the bench light on a computer set to dark", () => {
  expect(main).toMatch(/\.react-flow \{ color-scheme: light;/);
});
