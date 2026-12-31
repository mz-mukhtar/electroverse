import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { Docs } from "../../core/board";
import { liveBoard, type Person, type Socket } from "../../core/live";
import type { Op } from "../../core/ops";
import { getProject, type MergeResult, type ProjectView } from "../../core/projects";
import { ApiError } from "../../core/simulate";
import { Bench } from "../bench/Bench";
import { boardOf } from "../bench/flow";
import type { Holder } from "../bench/PartNode";
import { Mark } from "../Logo";
import { Chat, useChat } from "./Chat";
import { Dialog, SignInHere } from "./Dialog";
import { Documentation, FIELDS, partsList } from "./Documentation";
import { BLANK } from "./OpenLab";
import { People } from "./People";
import { BasedOn, failureOf } from "./ProjectsPage";
import { Versions, type Act } from "./Versions";

/** All dark enough for white text. Each comes with the person's name: never colour alone. */
const COLOURS = ["#7b2d8b", "#00695c", "#9a4b00", "#ad1457", "#3949ab", "#5b6500", "#455a64", "#6d4c41"];
const colourOf = (p: Person) => COLOURS[p.colour % COLOURS.length];

/** A name for this page that nobody can guess. crypto.randomUUID is missing on plain http. */
const newClient = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");

function connectTo(project: number, branch: number, client: string): Socket {
  const { protocol, host } = window.location;
  return new WebSocket(`${protocol === "https:" ? "wss" : "ws"}://${host}/api/projects/${project}/live?branch=${branch}&client=${client}`) as Socket;
}

async function standing(project: number) {
  try {
    await getProject(project);
    return "ok" as const;
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return "signed-out" as const;
    if (e instanceof ApiError && e.status === 404) return "gone" as const;
    throw e;
  }
}

function Here({ people, branch, branches }: { people: Person[]; branch: number; branches: ProjectView["branches"] }) {
  // Someone with several pages open is one person.
  const each = [...new Map(people.map((p) => [`${p.user}/${p.branch}`, p])).values()];
  if (!each.length) return null;
  return (
    <ul className="here" aria-label="Here now">
      {each.map((p) => (
        <li key={p.id} style={{ borderColor: colourOf(p) }}>
          <i style={{ background: colourOf(p) }} aria-hidden="true" />
          {p.name} <small>{p.role}{p.branch !== branch && `, on ${branches.find((b) => b.id === p.branch)?.name ?? "another branch"}`}</small>
        </li>
      ))}
    </ul>
  );
}

/** One branch of a project that has members: everyone on it shares this board. */
export function LiveWorkspace({ project: given, unsent, onProject, onMerged }: {
  project: ProjectView;
  /** Changes to put on the board first: those a private board had not saved. */
  unsent?: Op[];
  /** `moves` goes over to the branch of the reply. */
  onProject: (project: ProjectView, moves: boolean) => void;
  onMerged: (result: MergeResult, branch: string) => void;
}) {
  const [live] = useState(() => {
    const client = newClient();
    return liveBoard({
      board: given.branch.board, revision: given.branch.revision, role: given.role, project: given, unsent,
      connect: () => connectTo(given.id, given.branch.id, client), standing: () => standing(given.id),
    });
  });
  const state = useSyncExternalStore(live.subscribe, () => live.state);
  const [board] = useState(() => boardOf(live.fresh()));
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [tab, setTab] = useState("");
  useEffect(() => live.start(), [live]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (live.state.saving) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [live]);

  const project: ProjectView = { ...given, ...state.project, role: state.role };
  const connected = state.status === "live";
  const locked = !connected || state.role === "viewer";
  const chat = useChat(given.id, live, connected, tab === "chat");

  /** Takes an answer from the server. This board follows by itself; another branch opens afresh. */
  const take = (next: ProjectView) => {
    live.setProject({ id: next.id, name: next.name, owner: next.owner, members: next.members, branches: next.branches, versions: next.versions,
      based_on: next.based_on, publication: next.publication, hidden: next.hidden });
    onProject(next, next.branch.id !== given.branch.id);
  };
  const act: Act = async (request) => {
    setBusy(true);
    setNotice(undefined);
    try {
      if (!(await live.flush())) {
        setNotice("Your latest changes are not saved yet, so nothing was done.");
        return false;
      }
      // No revision: it is about the board as everyone has it at that moment.
      const next = await request(undefined);
      if (next) take(next);
      return true;
    } catch (e) {
      setNotice(failureOf(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const { docs } = state.board;
  const parts = useMemo(() => partsList(state.board.parts), [state.board.parts]);
  const write = (next: Docs) => {
    for (const [field] of FIELDS) if (next[field] !== docs[field]) live.setDoc(field, next[field]);
  };
  const writing = Object.fromEntries(Object.entries(state.writing).filter(([, w]) => w.id !== state.you).map(([field, w]) => [field, w.name]));
  const holders = useMemo(() => {
    const held = new Map<string, Holder[]>();
    for (const p of state.people)
      if (p.id !== state.you && p.branch === given.branch.id)
        for (const id of p.selected) held.set(id, [...(held.get(id) ?? []), { id: p.id, name: p.name, colour: colourOf(p) }]);
    return held;
  }, [state.people, state.you, given.branch.id]);
  const onTab = useCallback((id: string) => setTab(id), []);

  const tabs = [
    { id: "docs", label: "Documentation", content: (
      <Documentation docs={docs} board={parts} onChange={write} locked={locked} writing={writing} onEnter={live.write} onLeave={live.leave} />
    ) },
    { id: "versions", label: "Versions", content: <Versions project={project} act={act} busy={busy || !connected} onMerged={onMerged} onComments={(version, comments) =>
      live.setProject({ ...live.state.project, versions: live.state.project.versions.map((v) => (v.id === version ? { ...v, comments } : v)) })} /> },
    { id: "people", label: "People", content: <People project={project} onSharing={(sharing) => take({ ...project, ...sharing })} /> },
    { id: "chat", label: chat.unread ? `Chat (${chat.unread})` : "Chat", content: <Chat chat={chat} owner={state.role === "owner"} /> },
  ];

  const said = notice ?? state.notice;
  return (
    <>
      <header className="exbar openbar livebar">
        <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
        <div className="name">
          <nav aria-label="Breadcrumb"><a href="#/projects">My projects</a></nav>
          <h1 title={project.name}>{project.name} <small>({given.branch.name})</small></h1>
          <BasedOn credit={project.based_on} />
        </div>
        <Here people={state.people} branch={given.branch.id} branches={project.branches} />
        <div className="save-state" role="status">
          {state.status === "ended" ? <span className="error">{state.reason}</span>
            : state.status === "signed-out" ? <span className="error">You are signed out, so the board cannot be changed.</span>
              : state.status === "reconnecting" ? <span className="error">Reconnecting…</span>
                : state.status === "connecting" ? "Connecting…"
                  : said ? <span className="said">{said}</span>
                    : state.role === "viewer" ? "View only"
                      : state.saving ? "Saving…" : "Saved"}
        </div>
        {state.status === "signed-out" && <button className="outline" onClick={() => setSigningIn(true)}>Sign in</button>}
      </header>
      <main className="bench" inert={busy}>
        <Bench setup={BLANK} mode="show" board={board} open={{ tabs, locked, live, holders, onTab }} place={`project-${given.id}`}
               paper={{ title: project.name, docs }} />
      </main>
      {signingIn && (
        <Dialog title="Sign in again" onClose={() => setSigningIn(false)}>
          <SignInHere onDone={() => { setSigningIn(false); live.retry(); }} />
        </Dialog>
      )}
    </>
  );
}
