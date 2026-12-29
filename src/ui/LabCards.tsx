import { available, CATALOGUE } from "./catalogue";
import { hrefOf } from "./route";

/** A card for every lab that has something to open. */
export function LabCards() {
  return (
    <ul className="cards">
      {CATALOGUE.filter((g) => g.id && available(g).length).map((group) => {
        const count = available(group).length;
        return (
          <li key={group.id}>
            <a className="card" href={hrefOf(group.id!)}>
              {group.id === "divider" && <span className="start">Start here</span>}
              <strong>{group.title}</strong>
              <span>{group.about}</span>
              <small>{count} {count === 1 ? "experiment" : "experiments"}</small>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
