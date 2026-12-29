import "katex/dist/katex.min.css";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { Content } from "../experiment/content";

/** The written sections of a component or instrument. */
export default function PartText({ content }: { content: Content }) {
  return (
    <>
      {content.sections.map(({ heading, body }) => (
        <section key={heading}>
          <h2>{heading}</h2>
          <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{body}</Markdown>
        </section>
      ))}
    </>
  );
}
