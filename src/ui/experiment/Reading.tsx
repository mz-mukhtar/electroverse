import { useEffect, useState, type ReactNode } from "react";
import "./manual.css";

/**
 * Links to the sections on the left, and the text in one column. The links are
 * buttons because the address after # already says which page this is.
 */
export function Reading({ sections, children }: { sections: { id: string; title: string }[]; children: ReactNode }) {
  const [current, setCurrent] = useState(sections[0]?.id);

  // The section whose heading was last to pass the top of the window.
  useEffect(() => {
    const follow = () => {
      const passed = sections.filter((s) => (document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity) < 120);
      setCurrent(passed.at(-1)?.id ?? sections[0]?.id);
    };
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  }, [sections.map((s) => s.id).join()]);

  function show(id: string) {
    const heading = document.getElementById(id);
    heading?.scrollIntoView();
    heading?.focus({ preventScroll: true });
    setCurrent(id);
  }

  return (
    <div className="reading-page">
      <nav className="onthispage" aria-label="On this page">
        {sections.map((s) => (
          <button key={s.id} aria-current={s.id === current ? "true" : undefined} onClick={() => show(s.id)}>{s.title}</button>
        ))}
      </nav>
      <article className="manual">{children}</article>
    </div>
  );
}
