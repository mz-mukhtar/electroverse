// A student's Markdown, drawn like the manuals. It is loaded when first looked at.
import "katex/dist/katex.min.css";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/** Raw HTML is off: it is left out. */
export default function Preview({ text }: { text: string }) {
  return <Markdown skipHtml remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]}>{text}</Markdown>;
}
