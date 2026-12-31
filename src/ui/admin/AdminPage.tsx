import { useContext, useEffect, useState } from "react";
import { decide, getOverview, getReported, type Action, type Overview, type ReportedItem } from "../../core/moderation";
import { ApiError } from "../../core/simulate";
import { day, failureOf } from "../projects/ProjectsPage";
import { Shown, WithPublic } from "../public/PublicPage";
import { SessionContext } from "../session";
import "../projects/projects.css";

const DONE: Record<Action, string> = { hide: "hid", unhide: "showed again", dismiss: "dismissed the reports on" };

function Item({ item, act }: { item: ReportedItem; act: (action: Action) => void }) {
  const { kind, id, title, reports, around } = item;
  return (
    <li>
      <h3>{kind === "message" ? title : item.public ? <a href={`#/admin/projects/${id}`}>{title}</a> : title}</h3>
      {kind === "project" && !item.public && <p><small>Its author has unpublished it since, so it cannot be looked at. Hidden, it stays out of the gallery if it is published again.</small></p>}
      {around && (
        <ol className="around">
          {around.map((m) => (
            <li key={m.id} className={m.id === id ? "reported" : undefined}>
              <small><strong>{m.by}</strong>, {day(m.created_at)}{m.id === id && ". Reported"}{m.hidden && ". Hidden"}</small>
              <p>{m.text}</p>
            </li>
          ))}
        </ol>
      )}
      <ul>{reports.map((r, i) => <li key={i}>“{r.reason}” <small>{r.by}, {day(r.at)}</small></li>)}</ul>
      <button className="outline" onClick={() => act("hide")}>Hide</button>{" "}
      <button onClick={() => act("dismiss")}>Dismiss</button>
    </li>
  );
}

/** What has been reported. The server gives it to admins only; for anyone else this page does not exist. */
export function AdminPage() {
  const { user } = useContext(SessionContext);
  const [overview, setOverview] = useState<Overview>();
  const [failure, setFailure] = useState<string>();
  const load = () => getOverview().then((o) => { setOverview(o); setFailure(undefined); }, (e) => {
    setOverview(undefined);
    setFailure(e instanceof ApiError && e.status === 404 ? "There is no page at this address." : failureOf(e));
  });
  useEffect(() => { void load(); }, [user?.email]);

  const act = async (kind: "project" | "message", id: number, action: Action) => {
    try {
      await decide(kind, id, action);
      await load();
    } catch (e) {
      setFailure(failureOf(e));
    }
  };

  if (!overview) return failure ? <p role="alert">{failure}</p> : <p>Loading…</p>;
  const { reports, hidden, log } = overview;
  return (
    <>
      <h1>Reports</h1>
      {failure && <p className="error" role="alert">{failure}</p>}
      <section aria-label="Open reports">
        <h2>Open</h2>
        {!reports.length && <p>Nothing is waiting.</p>}
        <ul className="reports">
          {reports.map((item) => <Item key={`${item.kind}${item.id}`} item={item} act={(action) => void act(item.kind, item.id, action)} />)}
        </ul>
      </section>
      <section aria-label="Hidden">
        <h2>Hidden</h2>
        {!hidden.length && <p>Nothing is hidden.</p>}
        <ul className="reports">
          {hidden.map((h) => (
            <li key={`${h.kind}${h.id}`}>
              {h.kind === "project" ? <a href={`#/admin/projects/${h.id}`}>{h.title}</a> : h.title} <small>since {day(h.hidden_at)}</small>{" "}
              <button onClick={() => void act(h.kind, h.id, "unhide")}>Unhide</button>
            </li>
          ))}
        </ul>
      </section>
      <section aria-label="What was done">
        <h2>What was done</h2>
        {!log.length && <p>Nothing yet.</p>}
        <ul>{log.map((l, i) => <li key={i}><small>{day(l.at)}</small> {l.admin} {DONE[l.action]} “{l.title}” ({l.kind} {l.item})</li>)}</ul>
      </section>
    </>
  );
}

/** A reported project as everyone could see it. */
export const ReportedPage = ({ id }: { id: number }) => <WithPublic id={id} get={getReported}>{(project) => <Shown project={project} admin />}</WithPublic>;
