import { useState } from "react";
import { same, type PlacedPart, type ProjectBoard } from "../../core/board";
import { analysisText, wireKey, wireText } from "../../core/compare";
import { PARTS } from "../../core/parts";
import { mergeBranch, previewMerge, type MergePreview, type MergeResult, type ProjectView, type Question, type Side } from "../../core/projects";
import { ApiError } from "../../core/simulate";
import { description } from "../bench/PartNode";
import { Dialog } from "./Dialog";
import { FIELDS } from "./Documentation";
import { failureOf } from "./ProjectsPage";
import { Compared, compareTwo, type Act, type Comparison } from "./Versions";

const placed = ({ part, x, y, rotate }: PlacedPart) =>
  `${[PARTS[part.type].name, description(part)].filter(Boolean).join(", ")} (at ${x}, ${y}${rotate ? `, turned ${rotate}°` : ""})`;

/** What a question is about, and what each side has. */
function worded(q: Question, shown: MergePreview): { title: string; main: string; branch: string; long?: boolean } {
  if (q.item.startsWith("part:")) {
    const { main, branch } = q as Extract<Question, { item: `part:${string}` }>;
    return { title: q.item.slice(5), main: main ? placed(main) : "not on the board", branch: branch ? placed(branch) : "not on the board" };
  }
  if (q.item.startsWith("wire:")) {
    const { main, branch } = q as Extract<Question, { item: `wire:${string}` }>;
    const title = main ? wireText(main, shown.main.board.parts) : wireText(branch!, shown.branch.board.parts);
    return { title: `Wire from ${title}`, main: main ? "joined" : "not joined", branch: branch ? "joined" : "not joined" };
  }
  if (q.item === "analysis") return { title: "Analysis", main: analysisText(q.main), branch: analysisText(q.branch) };
  const { item, main, branch } = q as Extract<Question, { item: `doc:${string}` }>;
  const text = (t: string | null) => t ?? "(the list made from the board)";
  return {
    title: `Documentation: ${FIELDS.find(([f]) => `doc:${f}` === item)?.[1]}`, long: true,
    main: text(main.text) || "(empty)", branch: text(branch.text) || "(empty)",
  };
}

/** The same parts where they are, wires, analysis and documentation, in whatever order. */
export const sameBranches = (a: ProjectBoard, b: ProjectBoard) => {
  const sorted = ({ parts, wires, analysis, docs }: ProjectBoard) => ({
    parts: [...parts].sort((p, q) => (p.part.id < q.part.id ? -1 : 1)), wires: wires.map(wireKey).sort(), analysis, docs });
  return same(sorted(a), sorted(b));
};

/** Compares a branch with main, asks what both changed, and merges. For the owner. */
export function Merge({ project, act, busy, onMerged }: {
  project: ProjectView; act: Act; busy: boolean; onMerged: (result: MergeResult, branch: string) => void;
}) {
  const main = project.branches[0];
  const others = project.branches.slice(1);
  const [chosen, setChosen] = useState<number>();
  const from = chosen ?? others.find((b) => b.id === project.branch.id)?.id ?? others[0].id;
  const [shown, setShown] = useState<{ preview: MergePreview; comparison: Comparison }>();
  /** The branch that was found to be no different from main. */
  const [nothing, setNothing] = useState<string>();
  const [picks, setPicks] = useState<Record<string, Side>>({});
  const [failure, setFailure] = useState<string>();
  const [comparing, setComparing] = useState(false);

  async function look() {
    setComparing(true);
    setFailure(undefined);
    setShown(undefined);
    setNothing(undefined);
    setPicks({});
    try {
      // What is on this screen counts too, so it is saved first.
      let preview: MergePreview | undefined;
      if (!(await act(async () => {
        preview = await previewMerge(project.id, from);
        return undefined;
      }, false))) return;
      // Nothing is run for two boards that are the same.
      if (sameBranches(preview!.main.board, preview!.branch.board)) return setNothing(preview!.branch.name);
      setShown({ preview: preview!, comparison: await compareTwo(preview!.main, preview!.branch) });
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setComparing(false);
    }
  }

  const merge = ({ preview }: { preview: MergePreview }) => act(async () => {
    try {
      const result = await mergeBranch(project.id, preview, picks);
      onMerged(result, preview.branch.name);
      return result.project;
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 409) throw e;
      // Not a conflict of this screen's own board, which is what 409 means elsewhere.
      setShown(undefined);
      throw new ApiError(e.message, 400);
    }
  }, true);

  const questions = shown?.preview.questions ?? [];
  const open = questions.filter((q) => !picks[q.item]).length;
  const all = (side: Side) => setPicks(Object.fromEntries(questions.map((q) => [q.item, side])));

  return (
    <section className="merge">
      <h3>Merge into {main.name}</h3>
      <label>
        What to merge
        <select value={from} disabled={busy || comparing} onChange={(e) => { setChosen(Number(e.target.value)); setShown(undefined); setNothing(undefined); }}>
          {others.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </label>
      <button disabled={busy || comparing} onClick={() => void look()}>{comparing ? "Comparing…" : `Show what differs from ${main.name}`}</button>
      {failure && <p className="error" role="alert">{failure}</p>}
      {nothing && <p role="status">There is nothing to merge: {nothing} is the same as {main.name}.</p>}
      {shown && (
        <>
          <Compared {...shown.comparison} />
          {Object.entries(shown.preview.renamed).map(([was, now]) => (
            <p key={was}>Both have a new part called {was}. Both are kept: the one from {shown.preview.branch.name} becomes <strong>{now}</strong>.</p>
          ))}
          {questions.length > 0 && (
            <div className="questions">
              <h4>Choose for each</h4>
              <p>{shown.preview.known_start ? "Both sides changed these since the branch started."
                : "This branch was made before its starting point was kept, so everything that differs is asked."}</p>
              <p>
                <button onClick={() => all("main")}>All from {shown.preview.main.name}</button>{" "}
                <button onClick={() => all("branch")}>All from {shown.preview.branch.name}</button>
              </p>
              {questions.map((q) => {
                const words = worded(q, shown.preview);
                return (
                  <fieldset key={q.item}>
                    <legend>{words.title}</legend>
                    {(["main", "branch"] as const).map((side) => (
                      <label key={side} className="pick">
                        <input type="radio" name={q.item} checked={picks[q.item] === side}
                               onChange={() => setPicks((p) => ({ ...p, [q.item]: side }))} />
                        <span><strong>{shown.preview[side].name}</strong>: <span className={words.long ? "long" : undefined}>{words[side]}</span></span>
                      </label>
                    ))}
                  </fieldset>
                );
              })}
            </div>
          )}
          <button className="run" disabled={busy || open > 0} onClick={() => void merge(shown)}>Merge</button>
          {open > 0 && <small role="status">{open} still to choose. Nothing is saved until then.</small>}
          <small>{main.name} as it is now is saved as a version first.</small>
        </>
      )}
    </section>
  );
}

/** What a merge did that the owner may not expect. */
export function Merged({ result, branch, onClose }: { result: MergeResult; branch: string; onClose: () => void }) {
  const main = result.project.branches[0].name;
  const end = (t: { part: string; terminal: string }) => `${t.part} (${t.terminal})`;
  return (
    <Dialog title={`Merged into ${main}`} close="Close" onClose={onClose}>
      <p>{main} now has what was on {branch}. {main} as it was is kept as the version “{result.project.versions[0]?.name}”.</p>
      {Object.keys(result.renamed).length > 0 && (
        <>
          <p>Both had a new part of the same name. The one from {branch} was given another, there too:</p>
          <ul>{Object.entries(result.renamed).map(([was, now]) => <li key={was}>{was} is now {now}</li>)}</ul>
        </>
      )}
      {result.dropped.length > 0 && (
        <>
          <p>These wires were left out, because a part they join is gone:</p>
          <ul>{result.dropped.map((w) => <li key={`${end(w.from)} ${end(w.to)}`}>{end(w.from)} to {end(w.to)}</li>)}</ul>
        </>
      )}
    </Dialog>
  );
}
