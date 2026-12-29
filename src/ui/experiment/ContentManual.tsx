import "katex/dist/katex.min.css";
import { Fragment, type ReactNode } from "react";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { Content } from "./content";

/** A written manual page, with the circuit drawn from the experiment's data. */
export default function ContentManual({ content, circuit, start }: {
  content: Content; circuit: ReactNode; start: string;
}) {
  return (
    <article className="manual">
      {!content.reviewed && <p className="draft" role="note">Draft, not yet checked</p>}
      {content.sections.map(({ heading, body }) => (
        <Fragment key={heading}>
          <h2>{heading}</h2>
          <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{body}</Markdown>
          {heading === "Circuit" && circuit}
        </Fragment>
      ))}
      <p><a className="button" href={start}>Start the experiment</a></p>
    </article>
  );
}
