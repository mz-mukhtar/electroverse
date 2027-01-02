import { useContext, useEffect, useState, type FormEvent } from "react";
import { createProject, deleteProject, listProjects, renameProject, type Credit, type ProjectSummary, type Role } from "../../core/projects";
import { ApiError } from "../../core/simulate";
import { SessionContext } from "../session";
import { SignInHere } from "./Dialog";
import "./projects.css";

export const failureOf = (e: unknown) => (e instanceof ApiError ? e.message : "The server could not be reached.");

export const day = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export const roleName = (role: Role) => ({ owner: "its owner", editor: "an editor", viewer: "a viewer" })[role];

/** Whose public project a copy was made from. */
export const BasedOn = ({ credit }: { credit?: Credit | null }) =>
  credit ? <small className="credit">Based on {credit.title} by {credit.author}</small> : null;

const nameIn = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return String(new FormData(event.currentTarget).get("name") ?? "");
};

export function ProjectsPage() {
  const { user } = useContext(SessionContext);
  const [projects, setProjects] = useState<ProjectSummary[]>();
  const [failure, setFailure] = useState<string>();
  const [renaming, setRenaming] = useState<number>();

  const load = () => listProjects().then(setProjects, (e) => setFailure(failureOf(e)));
  useEffect(() => {
    if (user) void load();
  }, [user?.email]);

  async function act(run: () => Promise<unknown>) {
    setFailure(undefined);
    try {
      await run();
    } catch (e) {
      setFailure(failureOf(e));
    }
  }

  if (user === undefined) return <p>Loading…</p>;
  if (!user)
    return (
      <>
        <h1>My projects</h1>
        <p>Sign in to see your projects. The <a href="#/open">open lab</a> works without an account.</p>
        <SignInHere />
      </>
    );

  const own = projects?.filter((p) => p.role !== "editor" && p.role !== "viewer");
  const shared = projects?.filter((p) => p.role === "editor" || p.role === "viewer") ?? [];

  return (
    <>
      <h1>My projects</h1>
      <form className="named" onSubmit={(e) => {
        const name = nameIn(e);
        void act(async () => { window.location.hash = `#/projects/${(await createProject(name)).id}`; });
      }}>
        <label>New project <input name="name" autoComplete="off" required maxLength={80} placeholder="Name" /></label>
        <button className="run">Create</button>
      </form>
      {failure && <p className="error" role="alert">{failure}</p>}
      {!projects && !failure && <p>Loading…</p>}
      {own?.length === 0 && <p>You have no projects yet. Name one above, save a board from the <a href="#/open">open lab</a>, or copy one from the <a href="#/gallery">gallery</a>.</p>}
      <ul className="rows projects">
        {own?.map((p) => (
          <li key={p.id}>
            {renaming === p.id ? (
              <form className="named" onSubmit={(e) => {
                const name = nameIn(e);
                void act(async () => {
                  await renameProject(p.id, name);
                  setRenaming(undefined);
                  await load();
                });
              }}>
                <input name="name" autoComplete="off" aria-label={`New name for ${p.name}`} defaultValue={p.name} required maxLength={80} autoFocus />
                <button>Save name</button>
                <button type="button" onClick={() => setRenaming(undefined)}>Cancel</button>
              </form>
            ) : (
              <>
                <a href={`#/projects/${p.id}`}><span className="what"><strong>{p.name}</strong>
                  <span>Changed {day(p.updated_at)}{p.public && ". Public"}{p.based_on && <>. <BasedOn credit={p.based_on} /></>}</span></span></a>
                <button onClick={() => setRenaming(p.id)}>Rename</button>
                <button onClick={() => {
                  if (window.confirm(`Delete “${p.name}” with all its versions? This cannot be undone.`))
                    void act(async () => { await deleteProject(p.id); await load(); });
                }}>Delete</button>
              </>
            )}
          </li>
        ))}
      </ul>
      {shared.length > 0 && (
        <>
          <h2>Shared with me</h2>
          <ul className="rows projects shared">
            {shared.map((p) => (
              <li key={p.id}>
                <a href={`#/projects/${p.id}`}>
                  <span className="what"><strong>{p.name}</strong><span>From {p.owner}. You are {roleName(p.role)}. Changed {day(p.updated_at)}</span></span>
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
