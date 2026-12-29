import { CATALOGUE } from "./catalogue";
import { LabCards } from "./LabCards";
import { hrefOf } from "./route";

export function LabsPage({ preview }: { preview: boolean }) {
  const coming = CATALOGUE.flatMap((g) => g.entries).filter((e) => e.coming);
  return (
    <>
      <h1>Labs</h1>
      <LabCards />
      <details className="planned">
        <summary>Planned ({coming.length})</summary>
        <ul className="list">
          {coming.map((entry) => (
            <li key={entry.id}>
              <span className="status">Coming</span>
              {/* ?preview in the address lets an instructor open these. */}
              {preview && entry.lab ? <a href={hrefOf(entry.lab, entry.id)}>{entry.title}</a> : <span>{entry.title}</span>}
              <small>{entry.coming}</small>
            </li>
          ))}
        </ul>
      </details>
    </>
  );
}
