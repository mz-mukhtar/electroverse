import { useCallback, useContext, useMemo, useRef, useState, type FormEvent } from "react";
import { noDocs, type Drawing } from "../../core/board";
import type { Setup } from "../../core/experiment";
import { createProject } from "../../core/projects";
import { ApiError } from "../../core/simulate";
import { Bench, type Board } from "../bench/Bench";
import { boardOf, drawingOf } from "../bench/flow";
import { Mark } from "../Logo";
import { SessionContext } from "../session";
import { Dialog, SignInHere } from "./Dialog";
import { clearScratch, keepScratch, loadScratch } from "./scratch";

/** The bench with nothing on it and nothing to compare with. */
export const BLANK: Setup = {
  id: "open", title: "Open lab", steps: [], expected: [], layout: {},
  circuit: { parts: [], wires: [], analysis: { type: "op" } },
};

function SaveAs({ drawing, onClose }: { drawing: () => Drawing; onClose: () => void }) {
  const { user } = useContext(SessionContext);
  const [failure, setFailure] = useState<string>();
  const [waiting, setWaiting] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "");
    setWaiting(true);
    setFailure(undefined);
    try {
      const project = await createProject(name, { ...drawing(), docs: noDocs });
      clearScratch();
      window.location.hash = `#/projects/${project.id}`;
    } catch (e) {
      setFailure(e instanceof ApiError ? e.message : "The server could not be reached.");
      setWaiting(false);
    }
  }

  return (
    <Dialog title={user ? "Save as a project" : "Sign in to save"} onClose={onClose}>
      {!user ? (
        <>
          <p>Your board stays as it is.</p>
          <SignInHere />
        </>
      ) : (
        <form className="named" onSubmit={save}>
          <label>Name <input name="name" autoComplete="off" required maxLength={80} autoFocus /></label>
          <button className="run" disabled={waiting}>{waiting ? "Saving…" : "Save"}</button>
          {failure && <p className="error" role="alert">{failure}</p>}
        </form>
      )}
    </Dialog>
  );
}

export function OpenLab() {
  const { user } = useContext(SessionContext);
  const [start] = useState(loadScratch);
  const drawing = useRef(start);
  const board = useMemo(() => boardOf(start), [start]);
  const [asking, setAsking] = useState(false);
  const onBoard = useCallback((changed?: Board) => {
    if (!changed) return;
    drawing.current = drawingOf(changed);
    keepScratch(drawing.current);
  }, []);

  return (
    <>
      <header className="exbar openbar">
        <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
        <h1>Open lab</h1>
        {user && <a href="#/projects">My projects</a>}
        <button className="outline" onClick={() => setAsking(true)}>Save as project</button>
      </header>
      <main className="bench">
        <Bench setup={BLANK} mode="show" board={board} onBoard={onBoard} open={{}} place="open" />
      </main>
      {asking && <SaveAs drawing={() => drawing.current} onClose={() => setAsking(false)} />}
    </>
  );
}
