import { expect, it } from "vitest";

const sheets = import.meta.glob("../src/**/*.css", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
// The tokens of design/DESIGN.md.
const COLOURS = {
  ink: "#14213d", muted: "#52607a", action: "#1747b8", lead: "#c7361b", line: "#cdd8c7",
  pad: "#eef4e8", grid: "#d6e4cd", page: "#fbfcfa", surface: "#ffffff", focus: "#e0a100", warning: "#7a4d00",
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

it("rings the focused control, and casts no shadows", () => {
  expect(main).toContain(":focus-visible { outline: 3px solid var(--focus)");
  // Except the guide card, as design/DESIGN.md allows.
  for (const [path, css] of Object.entries(sheets))
    if (!path.endsWith("/tour.css")) expect(css, path).not.toMatch(/box-shadow:(?! none)/);
});
