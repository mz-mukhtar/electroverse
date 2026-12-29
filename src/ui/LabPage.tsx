import { CATALOGUE } from "./catalogue";
import { hrefOf } from "./route";

export function LabPage({ lab, preview }: { lab: string; preview: boolean }) {
  const group = CATALOGUE.find((g) => g.id === lab)!;
  return (
    <>
      <p><a href="#/labs">← Labs</a></p>
      <h1>{group.title}</h1>
      <ul className="list">
        {group.entries.filter((e) => preview || !e.coming).map((entry) => (
          <li key={entry.id}>
            <span className={entry.coming ? "status" : "status ready"}>{entry.coming ? "Coming" : "Available"}</span>
            <a href={hrefOf(lab, entry.id)}>{entry.title}</a>
            <small>{entry.coming ?? entry.aim}</small>
          </li>
        ))}
      </ul>
    </>
  );
}
