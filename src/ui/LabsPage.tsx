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
      <details className="planned">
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
      </details>
    </>
  );
}
