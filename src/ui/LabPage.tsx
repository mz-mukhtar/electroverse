import { CATALOGUE } from "./catalogue";
import { hrefOf } from "./links";

export function LabPage({ lab, preview }: { lab: string; preview: boolean }) {
  const group = CATALOGUE.find((g) => g.id === lab)!;
  const entries = group.entries.filter((e) => preview || !e.coming);
  return (
    <>
      <a className="back" href="#/labs">All labs</a>
      <h1>{group.title}</h1>
      <p className="lede">{entries.length} {entries.length === 1 ? "experiment" : "experiments"}. {group.about}</p>
      <ol className="rows" data-tour="lab">
        {entries.map((entry, i) => {
          // "I-3: Wheatstone bridge" is numbered I-3; a title without one is counted.
          const [code, ...rest] = entry.title.split(": ");
          return (
            <li key={entry.id}>
              <a href={hrefOf(lab, entry.id)}>
                <span className="code">{rest.length ? code : i + 1}</span>
                <span className="what">
                  <strong>{rest.length ? rest.join(": ") : entry.title}</strong>
                  <span>{entry.coming ?? entry.aim}</span>
                </span>
                <span className="go">{entry.coming ? "Coming" : "Open"}</span>
              </a>
            </li>
          );
        })}
      </ol>
    </>
  );
}
