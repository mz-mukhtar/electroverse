import { parseContent, type Content } from "../experiment/content";

export const HEADINGS = [
  "What it does", "Key properties", "How to identify and read it", "How to connect and test it",
  "Safety and common mistakes",
] as const;

const files = import.meta.glob("../../content/parts/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

export const PAGES: Record<string, Content> = Object.fromEntries(
  Object.entries(files).map(([path, file]) => [path.replace(/^.*\/(.*)\.md$/, "$1"), parseContent(file)]),
);
