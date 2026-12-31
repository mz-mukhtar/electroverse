import { ERRORS, errorOf } from "../../core/errors";

/** A link to a code's help page, in a new tab so that the board stays as it is. */
export function HelpLink({ code }: { code?: string }) {
  const entry = errorOf(code);
  if (!entry) return null;
  return <a href={`#/help/${entry.code}`} target="_blank" rel="noopener" title={entry.title}>Help</a>;
}

export function Help({ code }: { code?: string }) {
  const entry = errorOf(code);
  if (entry)
    return (
      <article>
        <p><a className="back" href="#/help">← All help pages</a></p>
        <h1>{entry.title}</h1>
        <h2>Cause</h2>
        <p>{entry.cause}</p>
        <h2>How to fix it</h2>
        <p>{entry.fix}</p>
        <h2>Example</h2>
        <p>{entry.example}</p>
      </article>
    );
  return (
    <>
      <h1>Help with errors</h1>
      <p className="lede">What each message means, and what to do about it.</p>
      <ul className="rows">
        {ERRORS.map((e) => (
          <li key={e.code}><a href={`#/help/${e.code}`}><span className="what"><strong>{e.title}</strong></span></a></li>
        ))}
      </ul>
    </>
  );
}
