// A student's Markdown, drawn like the manuals. It is loaded when first looked at.
import "katex/dist/katex.min.css";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/** Raw HTML is off: it is left out. */
export default function Preview({ text }: { text: string }) {
  return (
    <Markdown skipHtml remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={{
      // A link opens in a tab of its own, so that the project stays. An unsafe address is emptied, and an empty
      // link, followed, would load the app afresh: it does nothing, by any button.
      a: ({ node, href, ...link }) => href
        ? <a {...link} href={href} target="_blank" rel="noopener noreferrer" />
        : <a {...link} href="" onClick={(e) => e.preventDefault()} onAuxClick={(e) => e.preventDefault()} />,
    }}>
      {text}
    </Markdown>
  );
}
