import { CATALOGUE } from "./catalogue";

export function Menu() {
  // ?preview in the address lets an instructor open experiments marked Coming.
  const preview = new URLSearchParams(window.location.search).has("preview");
  return (
    <>
      {CATALOGUE.map((group) => (
        <section key={group.title}>
          <h2>{group.title}</h2>
          <ul className="menu">
            {group.entries.map((entry) => (
              <li key={entry.id}>
                <span className={entry.coming ? "status" : "status ready"}>{entry.coming ? "Coming" : "Available"}</span>
                {entry.lab && (!entry.coming || preview) ? (
                  <a href={`#/${entry.lab}/${entry.id}`}>{entry.title}</a>
                ) : (
                  <span>{entry.title}</span>
                )}
                {entry.coming && <small>{entry.coming}</small>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
