import { groupOf } from "./catalogue";
import { hrefOf } from "./links";

export function LabPage({ lab, preview }: { lab: string; preview: boolean }) {
  const group = groupOf(lab)!;
  const entries = group.entries.filter((e) => preview || !e.coming);
  return (
    <>
      <a className="back" href="#/labs">All labs</a>
      <h1>{group.title}</h1>
      <p className="lede">{entries.length} {entries.length === 1 ? "experiment" : "experiments"}. {group.about}</p>
      <ol className="rows" data-tour="lab">
        {entries.map((entry) => (
          <li key={entry.id}>
            <a href={hrefOf(entry.lab!, entry.id)}>
              <span className="what">
                <strong>{entry.title}</strong>
                <span>{entry.coming ?? entry.aim}</span>
              </span>
              <span className="go">{entry.coming ? "Coming soon" : "Open"}</span>
            </a>
          </li>
        ))}
      </ol>
    </>
  );
}
