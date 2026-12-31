import { useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { reportProject } from "../../core/moderation";
import { copyPublic, getPublic, type PublicProject } from "../../core/public";
import { ApiError } from "../../core/simulate";
import { Bench } from "../bench/Bench";
import { boardOf } from "../bench/flow";
import { Mark } from "../Logo";
import { Dialog, SignInHere } from "../projects/Dialog";
import { ReadDocs } from "../projects/Documentation";
import { BLANK } from "../projects/OpenLab";
import { BasedOn, failureOf } from "../projects/ProjectsPage";
import { ReportButton } from "../projects/Report";
import { SessionContext } from "../session";
import { date } from "./Gallery";

/** Reads a public project, and says so when there is none. */
export function WithPublic({ id, get = getPublic, children }: { id: number; get?: typeof getPublic; children: (project: PublicProject) => ReactNode }) {
  const [project, setProject] = useState<PublicProject>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    let current = true;
    get(id).then((p) => current && setProject(p), (e) => current && setFailure(e instanceof ApiError && e.status === 404
      ? "This project does not exist, or is not public." : failureOf(e)));
    return () => { current = false; };
  }, [id, get]);
  if (project) return children(project);
  return (
    <main className="signin">
      <p><a href="#/gallery">← Gallery</a></p>
      {failure ? <p className="error" role="alert">{failure}</p> : <p>Loading…</p>}
    </main>
  );
}

/** Makes the copy, after signing in if need be. */
function Copy({ project }: { project: PublicProject }) {
  const { user } = useContext(SessionContext);
  const [open, setOpen] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [waiting, setWaiting] = useState(false);

  async function copy() {
    setWaiting(true);
    setFailure(undefined);
    try {
      window.location.hash = `#/projects/${await copyPublic(project.id)}`;
    } catch (e) {
      setFailure(failureOf(e));
      setOpen(true);
      setWaiting(false);
    }
  }

  return (
    <>
      <button className="outline" disabled={waiting} onClick={() => (user ? void copy() : setOpen(true))}>{waiting ? "Copying…" : "Copy to my projects"}</button>
      {open && (
        <Dialog title={user ? "Copy to my projects" : "Sign in to copy"} onClose={() => setOpen(false)} close={user ? "Close" : "Cancel"}>
          {user && !failure ? (
            <>
              <p>You are signed in. The copy is a private project of your own.</p>
              <button className="run" disabled={waiting} onClick={() => void copy()}>Copy</button>
            </>
          ) : failure ? <p className="error" role="alert">{failure}</p> : (
            <>
              <p>Looking and running need no account. A copy is kept in one.</p>
              <SignInHere />
            </>
          )}
        </Dialog>
      )}
    </>
  );
}

/** `admin`: as an admin sees it, to decide about it. */
export function Shown({ project, admin }: { project: PublicProject; admin?: boolean }) {
  const { id, title, author, published_at, board, based_on, rebuild, yours } = project;
  const start = useMemo(() => boardOf(board), [board]);
  return (
    <>
      <header className="exbar openbar publicbar">
        <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
        <div className="name">
          <nav aria-label="Breadcrumb">{admin ? <a href="#/admin">Reports</a> : <a href="#/gallery">Gallery</a>}</nav>
          <h1 title={title}>{title}</h1>
          <small className="credit">By {author}, {date(published_at)}{based_on && ". "}<BasedOn credit={based_on} /></small>
        </div>
        {project.hidden && <strong>{yours ? "Hidden by an admin: only you can see this page" : "Hidden"}</strong>}
        {!yours && !admin && <ReportButton what="this project" send={(reason) => reportProject(id, reason)} />}
        {yours && <a href={`#/projects/${id}`}>Open your project</a>}
        {rebuild && !admin && <a href={`#/public/${id}/rebuild`}>Rebuild this</a>}
        {!admin && <Copy project={project} />}
      </header>
      <main className="bench">
        <Bench setup={BLANK} mode="show" board={start} place={`project-${id}`}
               open={{ look: true, locked: true, first: "docs", tabs: [{ id: "docs", label: "Documentation", content: <ReadDocs docs={board.docs} parts={board.parts} /> }] }} />
      </main>
    </>
  );
}

/** A public project: its circuit to look at and run, and its documentation. No account is needed. */
export const PublicPage = ({ id }: { id: number }) => <WithPublic id={id}>{(project) => <Shown project={project} />}</WithPublic>;
