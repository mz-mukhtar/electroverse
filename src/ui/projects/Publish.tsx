import { useState } from "react";
import type { ProjectView } from "../../core/projects";
import { publish, unpublish } from "../../core/public";
import { Dialog } from "./Dialog";
import { day } from "./ProjectsPage";
import type { Act } from "./Versions";

/** Making one saved version public. The owner does; the members see that it is. */
export function Publish({ project, act, busy }: { project: ProjectView; act: Act; busy: boolean }) {
  const { id, versions, publication, role, owner } = project;
  const [chosen, setChosen] = useState<number>();
  const [asking, setAsking] = useState(false);
  const version = versions.find((v) => v.id === chosen) ?? versions[0];
  const send = (run: () => ReturnType<typeof publish>) => act(async () => ({ ...project, ...(await run()) }), false);
  if (role !== "owner" && !publication) return null;

  return (
    <section className="publish" aria-label="Publish">
      <h3>Publish</h3>
      {publication ? (
        <p>
          <strong>Public</strong> since {day(publication.published_at)}: “{versions.find((v) => v.id === publication.version)?.name}”, as{" "}
          <a href={`#/public/${id}`}>{publication.title}</a>. Later changes are not shown{role === "owner" && " until you publish again"}.
        </p>
      ) : (
        <p><small>Show one saved version to everyone, in the <a href="#/gallery">gallery</a>. The rest of the project stays private.</small></p>
      )}
      {role === "owner" && (version ? (
        <>
          <label>
            Version to publish
            <select value={version.id} onChange={(e) => setChosen(Number(e.target.value))}>
              {versions.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
          <span>
            <button disabled={busy} onClick={() => setAsking(true)}>{publication ? "Publish again…" : "Publish…"}</button>{" "}
            {publication && (
              <button disabled={busy} onClick={() => {
                if (window.confirm("Unpublish this project? Its public page stops working. Copies that others made stay."))
                  void send(() => unpublish(id));
              }}>Unpublish</button>
            )}
          </span>
        </>
      ) : <p><small>Save a version first: that is what is published.</small></p>)}
      {asking && version && (
        <Dialog title={`Publish “${version.name}”`} onClose={() => setAsking(false)}>
          <p>These become visible to everyone, with or without an account:</p>
          <ul>
            <li>your name, <strong>{owner}</strong>, and the project’s name</li>
            <li>the circuit of this version</li>
            <li>its documentation</li>
          </ul>
          <p>Anyone with an account can copy it. You can unpublish at any time, but copies stay with those who made them.</p>
          <button className="run" onClick={() => { setAsking(false); void send(() => publish(id, version.id)); }}>Publish</button>
        </Dialog>
      )}
    </section>
  );
}
