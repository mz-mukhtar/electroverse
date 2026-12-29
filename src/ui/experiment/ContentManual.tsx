import "katex/dist/katex.min.css";
import { Fragment, type ReactNode } from "react";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import type { Content } from "./content";
import { Reading } from "./Reading";

const idOf = (heading: string) => `section-${heading.toLowerCase().replace(/\W+/g, "-")}`;

/** A written manual page, with the circuit drawn from the experiment's data. */
export default function ContentManual({ content, circuit, start, note }: {
  content: Content; circuit: ReactNode; start: string; note?: ReactNode;
}) {
  return (
    <Reading sections={content.sections.map((s) => ({ id: idOf(s.heading), title: s.heading }))}>
      {!content.reviewed && <p className="draft" role="note">Draft, not yet checked</p>}
      {note}
      {content.sections.map(({ heading, body }) => (
        <Fragment key={heading}>
          <h2 id={idOf(heading)} tabIndex={-1}>{heading}</h2>
          <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{body}</Markdown>
          {heading === "Circuit" && circuit}
        </Fragment>
      ))}
      <p><a className="button" href={start}>Go to the experiment</a></p>
    </Reading>
  );
}
