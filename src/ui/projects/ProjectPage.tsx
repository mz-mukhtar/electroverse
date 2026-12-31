import { useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { autosaver, type SaveState } from "../../core/autosave";
import type { Docs, Drawing, ProjectBoard } from "../../core/board";
import { diffBoards, type Op } from "../../core/ops";
import { getProject, saveDraft, type MergeResult, type ProjectView } from "../../core/projects";
import { ApiError } from "../../core/simulate";
import { Bench, type Board } from "../bench/Bench";
import { boardOf, drawingOf } from "../bench/flow";
import { Mark } from "../Logo";
import { SessionContext } from "../session";
import { Dialog, SignInHere } from "./Dialog";
import { Documentation, partsList } from "./Documentation";
import { BLANK } from "./OpenLab";
import { LiveWorkspace } from "./LiveWorkspace";
import { Merged } from "./Merge";
import { People } from "./People";
import { BasedOn, failureOf } from "./ProjectsPage";
import { Versions, type Act } from "./Versions";

/** How often to look whether someone has used an invite link. */
const LOOK_EVERY = 10_000;

/** One branch of a project of one's own on the bench, saving itself. With members it is a LiveWorkspace. */
function Workspace({ project, onProject, onShared, onMerged }: {
  project: ProjectView;
  /** `moves` puts the reply's board on the bench, in place of this one. */
  onProject: (project: ProjectView, moves: boolean) => void;
  /** Someone has joined. `unsent` is what this page has not saved. */
  onShared: (project: ProjectView, unsent: Op[]) => void;
  onMerged: (result: MergeResult, branch: string) => void;
}) {
  const [start] = useState<ProjectBoard>(project.branch.board);
  const drawing = useRef<Drawing>(start);
  const docs = useRef<Docs>(start.docs);
  const [written, setWritten] = useState(start.docs);
  const [parts, setParts] = useState(() => partsList(start.parts));
  const [state, setState] = useState<SaveState>({ status: "saved" });
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [saver] = useState(() => autosaver<ProjectBoard>({
    initial: start,
    revision: project.branch.revision,
    save: (board, revision) => saveDraft(project.id, project.branch.id, revision, board, () => void looking.current()),
    onState: setState,
  }));

  /** Goes over to the live board if the project has members now. */
  const looking = useRef(async () => {});
  looking.current = async () => {
    try {
      const now = await getProject(project.id, project.branch.id);
      if (!now.members.length || gone.current) return;
      if (await saver.flush()) return void (gone.current || onShared(await getProject(project.id, project.branch.id), []));
      const { saved, latest } = saver.contents;
      if (!gone.current) onShared(now, diffBoards(saved, latest));
    } catch {
      // It is asked again soon, and saving says itself when it fails.
    }
  };
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => { gone.current = true; };
  }, []);
  const invited = project.invites.length > 0;
  useEffect(() => {
    if (!invited) return;
    const timer = setInterval(() => void looking.current(), LOOK_EVERY);
    return () => clearInterval(timer);
  }, [invited]);
  // Changed elsewhere: by someone who has joined, perhaps.
  const conflict = state.status === "conflict";
  useEffect(() => { if (conflict) void looking.current(); }, [conflict]);

  const changed = useCallback(() => {
    const { parts, wires, analysis } = drawing.current;
    saver.change({ parts, wires, analysis, docs: docs.current });
  }, [saver]);
  const onBoard = useCallback((board?: Board) => {
    if (!board) return;
    drawing.current = drawingOf(board);
    setParts(partsList(drawing.current.parts));
    changed();
  }, [changed]);
  const write = (next: Docs) => {
    docs.current = next;
    setWritten(next);
    changed();
  };

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (saver.unsaved) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      void saver.flush(); // leaving for another page of the app
    };
  }, [saver]);

  const act: Act = async (request, moves) => {
    setBusy(true);
    setNotice(undefined);
    try {
      if (!(await saver.flush())) {
        setNotice("Your latest changes are not saved yet, so nothing was done.");
        return false;
      }
      const next = await request(saver.revision);
      if (next) onProject(next, moves);
      return true;
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setState({ status: "conflict" });
      else setNotice(failureOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  async function reload() {
    try {
      onProject(await getProject(project.id, project.branch.id), true);
    } catch (e) {
      setNotice(failureOf(e));
    }
  }

  const board = useMemo(() => boardOf(start), [start]);
  const tabs = [
    { id: "docs", label: "Documentation", content: <Documentation docs={written} board={parts} onChange={write} /> },
    { id: "versions", label: "Versions", content: <Versions project={project} act={act} busy={busy} onMerged={onMerged} onComments={(version, comments) =>
      onProject({ ...project, versions: project.versions.map((v) => (v.id === version ? { ...v, comments } : v)) }, false)} /> },
    { id: "people", label: "People", content: <People project={project} onSharing={(sharing) => onProject({ ...project, ...sharing }, false)} /> },
  ];

  return (
    <>
      <header className="exbar openbar">
        <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
        <div className="name">
          <nav aria-label="Breadcrumb"><a href="#/projects">My projects</a></nav>
          <h1 title={project.name}>{project.name} <small>({project.branch.name})</small></h1>
          <BasedOn credit={project.based_on} />
        </div>
        <div className="save-state" role="status">
          {notice ? <span className="error">{notice}</span>
            : state.status === "saved" ? "Saved"
              : state.status === "saving" ? "Saving…"
                : state.status === "failed" ? <span className="error">Not saved: {state.message}</span>
                  : <span className="error">Not saved: this project was changed somewhere else, in another tab perhaps.</span>}
        </div>
        {state.status === "conflict" && (
          <button className="outline" onClick={reload} title="What is on this screen is replaced by what was saved">Reload</button>
        )}
        {state.status === "failed" && state.code === 401 && (
          <button className="outline" onClick={() => setSigningIn(true)}>Sign in</button>
        )}
      </header>
      {/* No editing while the board is about to be replaced. */}
      <main className="bench" inert={busy}>
        <Bench setup={BLANK} mode="show" board={board} onBoard={onBoard} open={{ tabs }} place={`project-${project.id}`}
               paper={{ title: project.name, docs: written }} />
      </main>
      {signingIn && (
        <Dialog title="Sign in again" onClose={() => setSigningIn(false)}>
          <SignInHere onDone={() => { setSigningIn(false); void saver.flush(); }} />
        </Dialog>
      )}
    </>
  );
}

export function ProjectPage({ id }: { id: number }) {
  const { user } = useContext(SessionContext);
  const [project, setProject] = useState<ProjectView>();
  const [failure, setFailure] = useState<string>();
  /** Bumped when the board is replaced, which starts the bench afresh. */
  const [generation, setGeneration] = useState(0);
  const [merged, setMerged] = useState<{ result: MergeResult; branch: string }>();
  /** Whether it is on the live board, and what that has still to be sent. It stays there if everyone else leaves. */
  const [shared, setShared] = useState<{ id: number; unsent: Op[] }>();
  const signedIn = !!user;

  useEffect(() => {
    if (!signedIn) return;
    let current = true;
    getProject(id).then(
      (found) => current && setProject(found),
      (e) => current && setFailure(e instanceof ApiError && e.status === 404
        ? "This project does not exist, or is not yours." : failureOf(e)));
    return () => { current = false; };
  }, [id, signedIn]);

  const onProject = (next: ProjectView, moves: boolean) => {
    setProject(next);
    if (moves) {
      setGeneration((g) => g + 1);
      setShared((s) => s && { ...s, unsent: [] });
    }
  };
  const onMerged = (result: MergeResult, branch: string) => setMerged({ result, branch });
  const key = project && `${project.branch.id}/${generation}`;

  if (project && project.id === id)
    return (
      <>
        {project.members.length || shared?.id === id ? (
          <LiveWorkspace key={`live/${key}`} project={project} unsent={shared?.unsent} onProject={onProject} onMerged={onMerged} />
        ) : (
          <Workspace key={key} project={project} onProject={onProject} onMerged={onMerged} onShared={(next, unsent) => {
            setShared({ id, unsent });
            onProject(next, false);
          }} />
        )}
        {merged && <Merged {...merged} onClose={() => setMerged(undefined)} />}
      </>
    );
  return (
    <main className="signin">
      <p><a href="#/projects">← My projects</a></p>
      {user === null ? (
        <>
          <h1>Sign in to open this project</h1>
          <SignInHere />
        </>
      ) : failure ? <p className="error" role="alert">{failure}</p> : <p>Loading…</p>}
    </main>
  );
}
