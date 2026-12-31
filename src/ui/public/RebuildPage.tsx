import { useCallback, useMemo, useRef, useState } from "react";
import type { PublicProject } from "../../core/public";
import { setupOf, whyNotRebuild } from "../../core/rebuild";
import { Bench, type Board } from "../bench/Bench";
import { boardOf } from "../bench/flow";
import { Mark } from "../Logo";
import { ReadDocs } from "../projects/Documentation";
import { BLANK } from "../projects/OpenLab";
import { WithPublic } from "./PublicPage";

function Rebuild({ project }: { project: PublicProject }) {
  const { id, title, author, board } = project;
  const setup = useMemo(() => setupOf(title, board), [title, board]);
  const start = useMemo(() => boardOf(board), [board]);
  const refused = useMemo(() => (project.rebuild ? whyNotRebuild(board) : "Its author has not switched on “Rebuild this”."), [project]);
  const [shown, setShown] = useState(false);
  const [passed, setPassed] = useState(false);
  // What has been built stays while the finished circuit is looked at. Nothing is sent anywhere.
  const built = useRef<Board>(undefined);
  const keep = useCallback((b?: Board) => { built.current = b; }, []);
  const docs = { id: "docs", label: "Documentation", content: <ReadDocs docs={board.docs} parts={board.parts} /> };
  return (
    <>
      <header className="exbar openbar publicbar">
        <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
        <div className="name">
          <nav aria-label="Breadcrumb"><a href={`#/public/${id}`}>{title}</a></nav>
          <h1>Rebuild this</h1>
          <small className="credit">A circuit by {author}. What you build here is not saved.</small>
        </div>
        {!refused && (
          <button className="outline" aria-pressed={shown} onClick={() => setShown(!shown)}>{shown ? "Back to building" : "Show the circuit"}</button>
        )}
      </header>
      {refused ? (
        <main className="signin"><p role="alert">This circuit cannot be rebuilt. {refused}</p><p><a href={`#/public/${id}`}>Look at it instead</a></p></main>
      ) : (
        <main className="bench">
          {shown ? (
            <Bench key="show" setup={BLANK} mode="show" board={start} place={`project-${id}`} open={{ look: true, locked: true, first: "docs", tabs: [docs] }} />
          ) : (
            <Bench key="build" setup={setup} mode="build" guide={docs} board={built.current} onBoard={keep}
                   passed={passed} onPassed={() => setPassed(true)} place={`project-${id}`} />
          )}
        </main>
      )}
    </>
  );
}

/** A public project to wire oneself, from its parts and its documentation, and have checked. */
export const RebuildPage = ({ id }: { id: number }) => <WithPublic id={id}>{(project) => <Rebuild project={project} />}</WithPublic>;
