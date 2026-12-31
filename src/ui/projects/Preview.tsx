// A student's Markdown, drawn like the manuals. It is loaded when first looked at.
import "katex/dist/katex.min.css";
import type { MouseEvent } from "react";
import Markdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

/**
 * Follows a link to a place in the text, such as a footnote. The address stays,
 * because the app routes by the hash. Each field numbers its own footnotes from
 * one, so the field the link is in is looked through first.
 */
function goTo(event: MouseEvent<HTMLAnchorElement>, id: string) {
  event.preventDefault();
  const link = event.currentTarget;
  const place = [link.closest(".preview-text"), link.closest(".docs"), link.ownerDocument]
    .map((within) => within?.querySelector<HTMLElement>(`[id="${CSS.escape(id)}"]`)).find(Boolean);
  if (!place) return;
  place.scrollIntoView({ block: "center" });
  if (!place.matches("a")) place.tabIndex = -1;
  place.focus({ preventScroll: true }); // Tab goes on from there
}

/** Raw HTML is off: it is left out. */
export default function Preview({ text }: { text: string }) {
  return (
    <Markdown skipHtml remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex]} components={{
      // A link opens in a tab of its own, so that the project stays. An unsafe address is emptied, and an empty
      // link, followed, would load the app afresh: it does nothing, by any button.
      a: ({ node, href, ...link }) => href?.startsWith("#")
        ? <a {...link} href={href} onClick={(e) => goTo(e, href.slice(1))} onAuxClick={(e) => e.preventDefault()} />
        : href ? <a {...link} href={href} target="_blank" rel="noopener noreferrer" />
        : <a {...link} href="" onClick={(e) => e.preventDefault()} onAuxClick={(e) => e.preventDefault()} />,
    }}>
      {text}
    </Markdown>
  );
}
