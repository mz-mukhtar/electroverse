// The manual pages written for experiments, one Markdown file each in
// src/content/, named after the experiment's id.

export const HEADINGS = ["Aim", "Before you start", "Theory", "Circuit", "Apparatus", "Procedure", "Predict"] as const;

export interface Content {
  /** False until someone who knows the experiment has checked the page. */
  reviewed: boolean;
  /** The setups to draw under Circuit, in order; all of them when not said. */
  circuits?: string[];
  /** The text under each "## heading", in the order of the file. */
  sections: { heading: string; body: string }[];
}

export function parseContent(file: string): Content {
  const text = file.replace(/\r\n/g, "\n");
  const front = /^---\n([\s\S]*?)\n---\n/.exec(text);
  const [, ...parts] = text.slice(front?.[0].length ?? 0).split(/^## /m);
  const circuits = /^circuits:\s*(.+)$/m.exec(front?.[1] ?? "");
  return {
    circuits: circuits?.[1].split(",").map((id) => id.trim()),
    reviewed: /^reviewed:\s*true\s*$/m.test(front?.[1] ?? ""),
    sections: parts.map((part) => {
      const end = part.indexOf("\n");
      return { heading: part.slice(0, end).trim(), body: part.slice(end + 1).trim() };
    }),
  };
}

const files = import.meta.glob("../../content/*.md", { query: "?raw", import: "default", eager: true }) as Record<string, string>;

export const CONTENT: Record<string, Content> = Object.fromEntries(
  Object.entries(files).map(([path, file]) => [path.replace(/^.*\/(.*)\.md$/, "$1"), parseContent(file)]),
);
