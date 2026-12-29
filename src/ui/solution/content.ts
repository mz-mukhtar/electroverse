import { parseContent, type Content } from "../experiment/content";

const files = import.meta.glob("../../content/solutions/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

export const SOLUTIONS: Record<string, Content> = Object.fromEntries(
  Object.entries(files).map(([path, file]) => [path.replace(/^.*\/(.*)\.md$/, "$1"), parseContent(file)]),
);

/** The heading under which a solution explains differences from the simulator. */
export const COMPARED = "Compared with the simulator";
