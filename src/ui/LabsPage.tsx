import { CATALOGUE } from "./catalogue";
import { LabList } from "./LabList";
import { hrefOf } from "./links";

export function LabsPage({ preview }: { preview: boolean }) {
  const planned = CATALOGUE.map(({ title, entries }) => ({ title, entries: entries.filter((e) => e.coming) }))
    .filter((g) => g.entries.length);
  return (
    <>
      <h1>Labs</h1>
      <LabList />
      <a className="own-lab" href="#/open">
        <svg width="56" height="36" viewBox="0 0 56 36" aria-hidden="true">
          <rect x="4" y="4" width="48" height="28" rx="2" strokeDasharray="5 4" /><path d="M28 11v14M21 18h14" />
        </svg>
        <span>
          <strong>Build your own lab.</strong> Open an empty board, choose any parts and build your own circuit. Sign in to
          save it as a project.
        </span>
      </a>
      {planned.length > 0 && <details className="planned">
        <summary>Coming soon ({planned.reduce((sum, g) => sum + g.entries.length, 0)})</summary>
        {planned.map((group) => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            {/* A reason shared by the whole group is said once. */}
            {new Set(group.entries.map((e) => e.coming)).size === 1 && <p>{group.entries[0].coming}</p>}
            <ul className="list">
              {group.entries.map((entry) => (
                <li key={entry.id}>
                  {/* ?preview in the address lets an instructor open these. */}
                  {preview && entry.lab ? <a href={hrefOf(entry.lab, entry.id)}>{entry.title}</a> : <span>{entry.title}</span>}
                  {new Set(group.entries.map((e) => e.coming)).size > 1 && <small>{entry.coming}</small>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </details>}
    </>
  );
}
