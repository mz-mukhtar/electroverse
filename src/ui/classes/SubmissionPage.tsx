import { useContext, useEffect, useMemo, useState, type FormEvent } from "react";
import { getSubmission, reviewWork, type SubmissionView } from "../../core/classes";
import { ApiError } from "../../core/simulate";
import { Bench } from "../bench/Bench";
import { boardOf } from "../bench/flow";
import { Mark } from "../Logo";
import { SignInHere } from "../projects/Dialog";
import { ReadDocs } from "../projects/Documentation";
import { BLANK } from "../projects/OpenLab";
import { day, failureOf } from "../projects/ProjectsPage";
import { SessionContext } from "../session";
import { standing } from "./ClassPage";
import "../projects/projects.css";
import "./classes.css";

function Review({ work, onWork, reload }: { work: SubmissionView; onWork: (work: SubmissionView) => void; reload: () => void }) {
  const [failure, setFailure] = useState<{ text: string; newer: boolean }>();
  const [saved, setSaved] = useState(false);
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const mark = String(fields.get("mark") ?? "");
    setFailure(undefined);
    setSaved(false);
    try {
      onWork(await reviewWork(work.class.id, work.id, { revision: work.revision, feedback: String(fields.get("feedback") ?? ""), mark: mark ? Number(mark) : null }));
      setSaved(true);
    } catch (e) {
      setFailure({ text: failureOf(e), newer: e instanceof ApiError && e.status === 409 });
    }
  }
  return (
    <form className="assignment-form" onSubmit={save} onChange={() => setSaved(false)}>
      <label>Feedback <textarea name="feedback" rows={8} maxLength={5000} defaultValue={work.feedback ?? ""} /></label>
      <label>Mark out of 100, if you give one <input name="mark" type="number" min={0} max={100} step={1} defaultValue={work.mark ?? ""} /></label>
      <small>{work.reviewed_at ? `Reviewed ${day(work.reviewed_at)}. You can still change it.` : `${work.by} sees this when you save it, and can then no longer submit again.`}</small>
      <button className="run">Save review</button>
      {saved && <p role="status">Saved.</p>}
      {failure && <p className="error" role="alert">{failure.text} {failure.newer && <button type="button" onClick={reload}>Load it</button>}</p>}
    </form>
  );
}

function Work({ work, onWork, reload }: { work: SubmissionView; onWork: (work: SubmissionView) => void; reload: () => void }) {
  const { board, by, role, title, assignment, submitted_at, feedback, mark } = work;
  const start = useMemo(() => boardOf(board), [board]);
  const teaching = role === "instructor";
  const back = teaching ? `#/classes/${work.class.id}/assignments/${assignment.id}` : `#/classes/${work.class.id}`;
  return (
    <>
      <header className="exbar openbar publicbar">
        <a className="home" href="#/" aria-label="ElectroVerse home"><Mark /></a>
        <div className="name">
          <nav aria-label="Breadcrumb"><a href={back}>{assignment.title}</a></nav>
          <h1 title={title}>{title}</h1>
          <small className="credit">{teaching ? `By ${by}, ` : "Submitted "}{day(submitted_at)}</small>
        </div>
        <strong className="standing">{standing(work)}</strong>
      </header>
      <main className="bench">
        <Bench setup={BLANK} mode="show" board={start} open={{
          look: true, locked: true, first: teaching ? "review" : "docs",
          tabs: [
            { id: "docs", label: "Documentation", content: <ReadDocs docs={board.docs} parts={board.parts} /> },
            { id: "review", label: teaching ? "Review" : "Feedback", content: teaching ? <Review work={work} onWork={onWork} reload={reload} />
              : work.reviewed_at ? <>{mark !== null && <p><strong>{mark} out of 100</strong></p>}<p className="plain">{feedback || "No written feedback."}</p></>
              : <p>Your instructor has not reviewed this yet.</p> },
          ],
        }} />
      </main>
    </>
  );
}

/** Something handed in, to read and run: by the instructor, or by the student whose it is. */
export function SubmissionPage({ group, id }: { group: number; id: number }) {
  const { user } = useContext(SessionContext);
  const [work, setWork] = useState<SubmissionView>();
  const [failure, setFailure] = useState<string>();
  const load = () => getSubmission(group, id).then(setWork, (e) => setFailure(failureOf(e)));
  useEffect(() => { if (user) void load(); }, [group, id, user?.email]);
  if (work) return <Work key={work.revision} work={work} onWork={setWork} reload={() => void load()} />;
  return (
    <main className="signin">
      <p><a href={`#/classes/${group}`}>← Class</a></p>
      {user === null ? <><p>Sign in to open this.</p><SignInHere /></> : failure ? <p className="error" role="alert">{failure}</p> : <p>Loading…</p>}
    </main>
  );
}
