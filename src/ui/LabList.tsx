import type { ReactNode } from "react";
import { available, CATALOGUE } from "./catalogue";
import { hrefOf } from "./links";

/** A schematic symbol for each lab, drawn in a 56 by 36 box. */
const SYMBOLS: Record<string, ReactNode> = {
  divider: <path d="M28 0v5M22 5h12v10H22zM28 15v6M28 18h14M22 21h12v10H22zM28 31v5" />,
  lab1: <path d="M2 18h9l4-10 7 20 7-20 7 20 7-20 4 10h7" />,
  lab2: <path d="M2 18h18M20 7v22l18-11zM38 7v22M38 18h16" />,
  lab3: <path d="M16 3v30l26-15zM2 10h14M2 26h14M42 18h12" />,
  digital: <path d="M16 5h12a13 13 0 010 26H16zM2 11h14M2 25h14M41 18h13" />,
  wiring: <><circle cx="28" cy="18" r="13" /><path d="M19 9l18 18M37 9L19 27M2 18h13M41 18h13" /></>,
  comms: <path d="M2 18c4-16 9-16 13 0s9 16 13 0 9-16 13 0 9 16 13 0" />,
};

/** A row for every lab that has something to open, the whole row being the link. */
export function LabList({ withDivider = false }: { withDivider?: boolean }) {
  const groups = CATALOGUE.filter((g) => g.id && available(g).length && (withDivider || g.id !== "divider"));
  return (
    <ul className="lablist">
      {groups.map((group) => {
        const count = available(group).length;
        return (
          <li key={group.id}>
            <a className="labrow" href={hrefOf(group.id!)}>
              <svg width="56" height="36" viewBox="0 0 56 36" aria-hidden="true">{SYMBOLS[group.id!]}</svg>
              <span className="what">
                <strong>{group.title}</strong>
                <span>{group.about}</span>
                {group.id === "divider" && <em>Start here</em>}
              </span>
              <span className="count">{count} {count === 1 ? "experiment" : "experiments"}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
