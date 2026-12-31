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
      // An unsafe address is emptied, and an empty link, followed, would load the app afresh and leave the project.
      a: ({ node, href, ...link }) => <a {...link} href={href} onClick={href ? undefined : (e) => e.preventDefault()} />,
    }}>
      {text}
    </Markdown>
  );
}
