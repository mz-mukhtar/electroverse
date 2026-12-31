import { useContext, useEffect, useState } from "react";
import { getAssignment, getCircuits, type AssignmentView } from "../../core/classes";
import { commonErrors, type CommonErrors } from "../../core/common";
import { errorOf } from "../../core/errors";
import { SignInHere } from "../projects/Dialog";
import { day, failureOf } from "../projects/ProjectsPage";
import { SessionContext } from "../session";
import { Due, standing } from "./ClassPage";
import "../projects/projects.css";
import "./classes.css";

/** Counts the errors here, in the instructor's browser, with the students' own checks. */
function Common({ assignment, submitted }: { assignment: AssignmentView; submitted: number }) {
  const [found, setFound] = useState<CommonErrors & { of: number; compared: boolean }>();
  const [progress, setProgress] = useState<string>();
  const [failure, setFailure] = useState<string>();

  async function look() {
    setFailure(undefined);
    setFound(undefined);
    setProgress("Loading the submissions…");
    try {
      const { reference, circuits } = await getCircuits(assignment.class.id, assignment.id);
      const errors = await commonErrors(circuits, reference, (done) => setProgress(`Checked ${done} of ${circuits.length}…`));
      setFound({ ...errors, of: circuits.length, compared: !!reference });
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setProgress(undefined);
    }
  }

  return (
    <section aria-label="Common errors">
      <h2>Common errors</h2>
      <p>
        <small>
          These are errors in what was submitted, not every attempt. They are found by the open lab’s checks
          {assignment.reference ? ", and by comparing each circuit with your reference." : ". This assignment has no reference circuit to compare with."}
        </small>
      </p>
      <button disabled={!submitted || !!progress} onClick={() => void look()}>{found ? "Count again" : "Count common errors"}</button>
      {progress && <p role="status">{progress}</p>}
      {failure && <p className="error" role="alert">{failure}</p>}
      {found && (
        <>
          <p role="status">{found.clean} of {found.of} {found.of === 1 ? "submission has" : "submissions have"} none of these errors.</p>
          {found.counts.length > 0 && (
            <table>
              <thead><tr><th>Error</th><th>Submissions</th></tr></thead>
              <tbody>
                {found.counts.map(([code, count]) => (
                  <tr key={code}>
                    <td><a href={`#/help/${code}`}>{code === "part-missing" ? "A part of the reference is missing, or has another value" : errorOf(code)?.title ?? code}</a></td>
                    <td>{count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </>
      )}
    </section>
  );
}

/** An assignment for its instructor: where each student stands. */
export function AssignmentPage({ group, id }: { group: number; id: number }) {
  const { user } = useContext(SessionContext);
  const [assignment, setAssignment] = useState<AssignmentView>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    if (user) getAssignment(group, id).then(setAssignment, (e) => setFailure(failureOf(e)));
  }, [group, id, user?.email]);

  if (user === null) return <><h1>Assignment</h1><p>Sign in to open this assignment.</p><SignInHere /></>;
  if (!assignment) return <><p><a href={`#/classes/${group}`}>← Class</a></p>{failure ? <p className="error" role="alert">{failure}</p> : <p>Loading…</p>}</>;
  const { title, instructions, students } = assignment;
  return (
    <>
      <p><a href={`#/classes/${group}`}>← {assignment.class.name}</a></p>
      <h1>{title}</h1>
      <p><Due assignment={assignment} /></p>
      {instructions && <p className="plain">{instructions}</p>}
      <h2>Students</h2>
      {!students.length ? <p>Nobody has joined yet.</p> : (
        <div className="wide">
          <table>
            <thead><tr><th>Student</th><th>Work</th><th>Mark</th></tr></thead>
            <tbody>
              {students.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong>{s.left && " (left the class)"}<br /><small>{s.email}</small></td>
                  <td>
                    {standing(s.submission)}
                    {s.submission && <><br /><a href={`#/classes/${group}/submissions/${s.submission.id}`} aria-label={`Open the work of ${s.name}`}>{s.submission.title}</a> <small>{day(s.submission.submitted_at)}</small></>}
                  </td>
                  <td>{s.submission?.mark ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Common assignment={assignment} submitted={students.filter((s) => s.submission).length} />
    </>
  );
}
