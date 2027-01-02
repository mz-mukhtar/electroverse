import { useState, type FormEvent } from "react";
import type { ProjectBoard } from "../../core/board";
import { compareBoards, compareReadings, type Changes, type Readings } from "../../core/compare";
import {
  getVersion, newBranch, restoreVersion, saveVersion, switchBranch, type MergeResult, type ProjectView,
} from "../../core/projects";
import { simulate } from "../../core/simulate";
import { description } from "../bench/PartNode";
import { HelpLink } from "../help/Help";
import { Comments } from "./Comments";
import { Merge } from "./Merge";
import { Publish } from "./Publish";
import { day, failureOf } from "./ProjectsPage";

/**
 * Runs a request that depends on the saved draft, once it is saved. `moves` says
 * that the board on screen is to be replaced by the reply's. A request that
 * changes nothing about the project answers with nothing.
 */
export type Act = (request: (revision: number | undefined) => Promise<ProjectView | undefined>, moves: boolean) => Promise<boolean>;

export interface Comparison {
  changes: Changes;
  readings: Readings;
  names: [string, string];
}

/** Both are simulated again: no readings are stored. */
export const compareTwo = async (a: { name: string; board: ProjectBoard }, b: { name: string; board: ProjectBoard }): Promise<Comparison> =>
  ({ changes: compareBoards(a.board, b.board), readings: await compareReadings(a.board, b.board, simulate), names: [a.name, b.name] });

export function Compared({ changes, readings, names }: Comparison) {
  const lists: [string, string[]][] = [
    ["Parts added", changes.added.map((p) => `${p.id} ${description(p)}`.trim())],
    ["Parts removed", changes.removed.map((p) => `${p.id} ${description(p)}`.trim())],
    ["Changed values", changes.changed.map((c) => `${c.id} ${c.what}: ${c.before} → ${c.after}`.trim())],
    ["Wires added", changes.wiresAdded],
    ["Wires removed", changes.wiresRemoved],
  ];
  return (
    <div className="compared" role="status">
      <p>From <strong>{names[0]}</strong> to <strong>{names[1]}</strong>:</p>
      {lists.every(([, items]) => !items.length) && <p>The same parts, values, wires and analysis.</p>}
      {lists.filter(([, items]) => items.length).map(([title, items]) => (
        <section key={title}>
          <h4>{title}</h4>
          <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
        </section>
      ))}
      <h4>Readings</h4>
      {readings.failures.map((f) => (
        <p key={f.side} className="error">
          {names[f.side === "before" ? 0 : 1]} could not be simulated: {f.message} <HelpLink code={f.code} />
        </p>
      ))}
      {readings.rows.length > 0 && (
        <table>
          <caption>Readings that changed, from the simulator</caption>
          <thead><tr><th>Part</th><th>{names[0]}</th><th>{names[1]}</th></tr></thead>
          <tbody>
            {readings.rows.map((r) => <tr key={r.id}><td>{r.id}</td><td>{r.before ?? "—"}</td><td>{r.after ?? "—"}</td></tr>)}
          </tbody>
        </table>
      )}
      {!readings.failures.length && !readings.rows.length && (
        <p>{readings.unchanged ? "No reading changed." : "There are no readings to compare: a transient run reads only its meters, and a sweep is a plot."}</p>
      )}
    </div>
  );
}

export function Versions({ project, act, busy, onComments, onMerged }: {
  project: ProjectView;
  act: Act;
  busy: boolean;
  /** A version has this many comments now. */
  onComments: (version: number, count: number) => void;
  onMerged: (result: MergeResult, branch: string) => void;
}) {
  const { id, branch, branches, versions, role } = project;
  const mayEdit = role !== "viewer";
  const [compared, setCompared] = useState<Comparison>();
  /** The version whose comments are open. */
  const [reading, setReading] = useState<number>();
  const [comparing, setComparing] = useState(false);
  const [failure, setFailure] = useState<string>();
  const branchName = (of: number) => branches.find((b) => b.id === of)?.name;

  const fields = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    return (name: string) => String(data.get(name) ?? "");
  };

  async function compare(event: FormEvent<HTMLFormElement>) {
    const field = fields(event);
    setComparing(true);
    setFailure(undefined);
    setCompared(undefined);
    try {
      const [a, b] = await Promise.all([getVersion(id, Number(field("from"))), getVersion(id, Number(field("to")))]);
      setCompared(await compareTwo(a, b));
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setComparing(false);
    }
  }

  const choose = (name: string, label: string, start: number) => (
    <label>
      {label}
      <select name={name} defaultValue={versions[start]?.id}>
        {versions.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
      </select>
    </label>
  );

  return (
    <div className="versions">
      <label>
        Branch
        <select value={branch.id} disabled={busy} onChange={(e) => {
          // Read now: the request waits for the draft to be saved, and by then the box shows this branch again.
          const to = Number(e.target.value);
          void act(() => switchBranch(id, to), true);
        }}>
          {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>

      {mayEdit && <form className="save-version" onSubmit={async (e) => {
        const field = fields(e);
        const form = e.currentTarget;
        if (await act((revision) => saveVersion(id, branch.id, revision, field("name"), field("note")), false)) form.reset();
      }}>
        <h3>Save version</h3>
        <label>Name<input name="name" autoComplete="off" required maxLength={80} /></label>
        <label>Note<textarea name="note" rows={2} maxLength={500} /></label>
        <button disabled={busy}>Save version</button>
      </form>}

      <h3>Versions</h3>
      {!versions.length && <p><small>None yet. A version is a point you can come back to.</small></p>}
      <ul className="version-list">
        {versions.map((v) => (
          <li key={v.id}>
            <strong>{v.name}</strong>
            <small>{day(v.created_at)}, on {branchName(v.branch)}{v.by && `, by ${v.by}`}</small>
            {v.note && <p>{v.note}</p>}
            <span>
              {mayEdit && (
                <button disabled={busy} aria-label={`Restore ${v.name}`}
                        onClick={() => void act((revision) => restoreVersion(id, v.id, branch.id, revision), true)}>Restore</button>
              )}{" "}
              <button aria-expanded={reading === v.id} aria-label={`Comments on ${v.name}: ${v.comments ?? 0}`}
                      onClick={() => setReading(reading === v.id ? undefined : v.id)}>Comments ({v.comments ?? 0})</button>
            </span>
            {reading === v.id && (
              <Comments project={id} version={v.id} name={v.name} count={v.comments ?? 0} owner={role === "owner"}
                        onCount={(count) => onComments(v.id, count)} />
            )}
          </li>
        ))}
      </ul>

      <Publish project={project} act={act} busy={busy} />

      {mayEdit && versions.length > 0 && (
        <form key={`branch-${versions.length}`} onSubmit={(e) => {
          const field = fields(e);
          void act(() => newBranch(id, field("name"), Number(field("version"))), true);
        }}>
          <h3>New branch</h3>
          {choose("version", "Starting from", 0)}
          <label>Name<input name="name" autoComplete="off" required maxLength={80} /></label>
          <button disabled={busy}>Create branch</button>
        </form>
      )}

      {role === "owner" && branches.length > 1 && <Merge project={project} act={act} busy={busy} onMerged={onMerged} />}

      {versions.length > 1 && (
        <form key={`compare-${versions.length}`} onSubmit={compare}>
          <h3>Compare</h3>
          {choose("from", "From", 1)}
          {choose("to", "To", 0)}
          <button disabled={comparing}>{comparing ? "Comparing…" : "Compare"}</button>
        </form>
      )}
      {failure && <p className="error" role="alert">{failure}</p>}
      {compared && <Compared {...compared} />}
    </div>
  );
}
