import { useState } from "react";
import { getVersion, type ProjectView } from "../../core/projects";
import { publish, setRebuild, unpublish } from "../../core/public";
import { whyNotRebuild } from "../../core/rebuild";
import { ApiError } from "../../core/simulate";
import { Dialog } from "./Dialog";
import { day } from "./ProjectsPage";
import type { Act } from "./Versions";

/** Making one saved version public. The owner does; the members see that it is. */
export function Publish({ project, act, busy }: { project: ProjectView; act: Act; busy: boolean }) {
  const { id, versions, publication, hidden, role, owner } = project;
  const [chosen, setChosen] = useState<number>();
  const [asking, setAsking] = useState(false);
  const version = versions.find((v) => v.id === chosen) ?? versions[0];
  const send = (run: () => ReturnType<typeof publish>) => act(async () => ({ ...project, ...(await run()) }), false);
  if (role !== "owner" && !publication && !hidden) return null;

  /** The open lab's own checks come first; the server then sees that it runs. */
  async function rebuildable(version: number) {
    const reason = whyNotRebuild((await getVersion(id, version)).board);
    if (reason) throw new ApiError(reason, 422);
  }

  return (
    <section className="publish" aria-label="Publish">
      <h3>Publish</h3>
      {hidden && (
        <p className="error">
          An admin has hidden this project from the public. It is not in the gallery, and its link works only for its owner. Publishing it again does not change that.
        </p>
      )}
      {publication ? (
        <p>
          <strong>Public</strong> since {day(publication.published_at)}: “{versions.find((v) => v.id === publication.version)?.name}”, as{" "}
          <a href={`#/public/${id}`}>{publication.title}</a>. Later changes are not shown{role === "owner" && " until you publish again"}.
        </p>
      ) : (
        <p><small>Show one saved version to everyone, in the <a href="#/gallery">gallery</a>. The rest of the project stays private.</small></p>
      )}
      {role === "owner" && publication && (
        <label className="tick">
          <input type="checkbox" checked={publication.rebuild} disabled={busy} onChange={(e) => {
            const on = e.target.checked;
            void send(async () => {
              if (on) await rebuildable(publication.version);
              return setRebuild(id, on);
            });
          }} />{" "}
          Rebuild this: others get the parts unwired, build it from the documentation and have it checked
        </label>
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
          <button className="run" onClick={() => { setAsking(false); void send(async () => {
            const rebuild = !!publication?.rebuild;
            if (rebuild) await rebuildable(version.id).catch((e) => {
              throw e instanceof ApiError && e.status === 422 ? new ApiError(`Switch off “Rebuild this” to publish this version. ${e.message}`, 422) : e;
            });
            return publish(id, version.id, rebuild);
          }); }}>Publish</button>
        </Dialog>
      )}
    </section>
  );
}
