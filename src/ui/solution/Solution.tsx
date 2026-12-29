import "katex/dist/katex.min.css";
import { useState } from "react";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { Reading } from "../experiment/Reading";
import { circuits } from "../setups";
import { Answers } from "./Answers";
import { COMPARED, SOLUTIONS } from "./content";
import "./solution.css";

const idOf = (heading: string) => `solution-${heading.toLowerCase().replace(/\W+/g, "-")}`;

const Text = ({ body }: { body: string }) => (
  <Markdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{body}</Markdown>
);

/** An experiment's worked solution, kept closed until the student asks for it. */
export default function Solution({ experiment }: { experiment: string }) {
  const [shown, setShown] = useState(false);
  const content = SOLUTIONS[experiment];
  if (!content) return <p>No solution has been written for this experiment.</p>;
  if (!shown)
    return (
      <section className="try-first" data-tour="solution">
        <h2>Try it yourself first</h2>
        <p>Work out the values and run the experiment before you look. The solution is more use once you have an answer of your own.</p>
        <button className="run" onClick={() => setShown(true)}>Show the solution</button>
      </section>
    );

  const setups = circuits().find((e) => e.id === experiment)?.setups.filter((s) => s.expected.length) ?? [];
  const compared = content.sections.find((s) => s.heading === COMPARED);
  const main = content.sections.filter((s) => s !== compared);
  const sections = [...main.map((s) => s.heading), ...(setups.length ? ["Answers"] : []), ...(compared ? [COMPARED] : [])];
  return (
    <Reading sections={sections.map((title) => ({ id: idOf(title), title }))}>
      {!content.reviewed && <p className="draft" role="note">Draft, not yet checked</p>}
      {main.map(({ heading, body }) => (
        <section key={heading}>
          <h2 id={idOf(heading)} tabIndex={-1}>{heading}</h2>
          <Text body={body} />
        </section>
      ))}
      {setups.length > 0 && (
        <section>
          <h2 id={idOf("Answers")} tabIndex={-1}>Answers</h2>
          <p>Reference values are calculated or worked beforehand. Nothing here was measured on hardware.</p>
          <Answers setups={setups} />
        </section>
      )}
      {compared && (
        <section>
          <h2 id={idOf(COMPARED)} tabIndex={-1}>{COMPARED}</h2>
          <Text body={compared.body} />
        </section>
      )}
    </Reading>
  );
}
