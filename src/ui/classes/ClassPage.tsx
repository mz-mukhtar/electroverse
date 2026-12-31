import { useContext, useEffect, useState, type FormEvent } from "react";
import {
  addAssignment, deleteAssignment, deleteClass, getClass, inviteToClass, leaveClass, removeStudent, submitWork, switchOffClassInvite,
  type Assignment, type ClassView, type InstructorView, type Saved, type StudentView, type Submission,
} from "../../core/classes";
import { getVersion } from "../../core/projects";
import { whyNotRebuild } from "../../core/rebuild";
import { ApiError } from "../../core/simulate";
import { SignInHere } from "../projects/Dialog";
import { day, failureOf } from "../projects/ProjectsPage";
import { SessionContext } from "../session";
import { VersionPicker } from "./VersionPicker";
import "../projects/projects.css";
import "./classes.css";

/** Where a student stands with an assignment. */
export const standing = (s: Submission | null) =>
  !s ? "Not submitted" : s.reviewed_at ? `Reviewed${s.late ? " (late)" : ""}` : s.late ? "Late" : "Submitted";

export const Due = ({ assignment: { due_at } }: { assignment: Assignment }) => <small>{due_at ? `Due ${day(due_at)}` : "No due date"}</small>;

type Act = (run: () => Promise<ClassView | void>) => Promise<boolean>;

function Invite({ group, act }: { group: InstructorView; act: Act }) {
  /** The server keeps only its hash, so it is shown once. */
  const [link, setLink] = useState<string>();
  const [copied, setCopied] = useState("");
  const on = group.invite;
  return (
    <section className="invite" aria-label="Link for students">
      <h2>Invite students</h2>
      <p><small>Anyone with an account who opens the link can join, for 7 days or until you switch it off. No email is sent: pass the link on yourself.</small></p>
      {on && link && (
        <span className="made">
          <input readOnly value={link} aria-label="Link for students" onFocus={(e) => e.target.select()} />
          <button onClick={() => navigator.clipboard.writeText(link).then(() => setCopied("Copied"), () => setCopied("Select it and copy it yourself."))}>Copy</button>
          <span role="status">{copied}</span>
        </span>
      )}
      {on && <small>On until {day(on.expires_at)}.{!link && " A link is shown only when it is made: make a new one if you have lost it."}</small>}
      <span>
        <button onClick={() => void act(async () => {
          const { token, ...view } = await inviteToClass(group.id);
          setLink(`${window.location.origin}${window.location.pathname}#/classes/join/${token}`);
          setCopied("");
          return view;
        })}>{on ? "Replace with a new link" : "Make a link"}</button>{" "}
        {on && <button onClick={() => void act(() => switchOffClassInvite(group.id))}>Switch off</button>}
      </span>
    </section>
  );
}

function NewAssignment({ group, act }: { group: InstructorView; act: Act }) {
  const [compare, setCompare] = useState(false);
  const [reference, setReference] = useState<Saved>();
  const [round, setRound] = useState(0);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const field = (name: string) => String(new FormData(form).get(name) ?? "");
    const due = field("due");
    if (await act(async () => {
      if (compare && !reference) throw new ApiError("Choose a saved version for the reference circuit, or switch it off.", 422);
      if (compare && reference) {
        const reason = whyNotRebuild((await getVersion(reference.project, reference.version)).board, "A reference circuit");
        if (reason) throw new ApiError(reason, 422);
      }
      return addAssignment(group.id, {
        title: field("title"), instructions: field("instructions"), due_at: due ? Math.floor(new Date(due).getTime() / 1000) : null,
        reference: compare ? reference! : null,
      });
    })) {
      form.reset();
      setCompare(false);
      setRound((n) => n + 1);
    }
  }

  return (
    <details key={round}>
      <summary>Add an assignment</summary>
      <form className="assignment-form" onSubmit={add}>
        <label>Title <input name="title" required maxLength={80} /></label>
        <label>Instructions <textarea name="instructions" rows={5} maxLength={5000} /></label>
        <label>Due, if there is a date <input name="due" type="datetime-local" /></label>
        <label className="tick"><input type="checkbox" checked={compare} onChange={(e) => setCompare(e.target.checked)} /> Compare the work with a reference circuit of mine</label>
        {compare && (
          <>
            <VersionPicker which={(p) => p.role === "owner"} onPick={setReference} />
            <small>Only you see it. It is used to count common errors.</small>
          </>
        )}
        <button className="run">Add</button>
      </form>
    </details>
  );
}

function ForInstructor({ group, act }: { group: InstructorView; act: Act }) {
  const { id, students, assignments } = group;
  return (
    <>
      <section aria-label="Assignments">
        <h2>Assignments</h2>
        {!assignments.length && <p>None yet.</p>}
        <ul className="rows projects">
          {assignments.map((a) => (
            <li key={a.id}>
              <a href={`#/classes/${id}/assignments/${a.id}`}><span className="what"><strong>{a.title}</strong>
                <span><Due assignment={a} />. {a.submitted} of {students.length} submitted, {a.reviewed} reviewed</span></span></a>
              <button aria-label={`Delete ${a.title}`} onClick={() => {
                if (window.confirm(`Delete “${a.title}”? The ${a.submitted} submissions to it, with their feedback, are deleted as well.`)) void act(() => deleteAssignment(id, a.id));
              }}>Delete</button>
            </li>
          ))}
        </ul>
        <NewAssignment group={group} act={act} />
      </section>
      <Invite group={group} act={act} />
      <section aria-label="Students">
        <h2>Students ({students.length})</h2>
        {!students.length && <p>Nobody has joined yet.</p>}
        <ul className="member-list">
          {students.map((s) => (
            <li key={s.id}>
              <span><strong>{s.name}</strong> <small>{s.email}</small></span>
              <button aria-label={`Remove ${s.name}`} onClick={() => {
                if (window.confirm(`Remove ${s.name} from this class? What they submitted stays. The link for students is switched off as well.`)) void act(() => removeStudent(id, s.id));
              }}>Remove</button>
            </li>
          ))}
        </ul>
      </section>
      <button onClick={() => {
        if (window.confirm(`Delete “${group.name}”? Its assignments, everything the students submitted and your feedback are deleted for good.`))
          void act(async () => { await deleteClass(id); window.location.hash = "#/classes"; });
      }}>Delete this class</button>
    </>
  );
}

function Task({ group, assignment, act }: { group: StudentView; assignment: StudentView["assignments"][number]; act: Act }) {
  const { submission } = assignment;
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<Saved>();
  return (
    <li aria-label={assignment.title}>
      <h3>{assignment.title}</h3>
      <p><strong className="standing">{standing(submission)}</strong> <Due assignment={assignment} /></p>
      {assignment.instructions && <p className="plain">{assignment.instructions}</p>}
      {submission && <p><a href={`#/classes/${group.id}/submissions/${submission.id}`}>{submission.title}</a>, submitted {day(submission.submitted_at)}</p>}
      {submission?.reviewed_at ? (
        <div className="feedback">
          {submission.mark !== null && <p><strong>{submission.mark} out of 100</strong></p>}
          <p className="plain">{submission.feedback || "No written feedback."}</p>
        </div>
      ) : open ? (
        <form className="assignment-form" onSubmit={(e) => {
          e.preventDefault();
          if (saved) void act(() => submitWork(group.id, assignment.id, saved)).then((done) => done && setOpen(false));
        }}>
          <VersionPicker which={(p) => p.role !== "viewer"} onPick={setSaved} />
          <small>A copy goes to your instructor. What you change in the project later does not change it.</small>
          <span><button className="run" disabled={!saved}>Submit</button> <button type="button" onClick={() => setOpen(false)}>Cancel</button></span>
        </form>
      ) : <button className="outline" onClick={() => setOpen(true)}>{submission ? "Submit again" : "Submit a project"}</button>}
    </li>
  );
}

export function ClassPage({ id }: { id: number }) {
  const { user } = useContext(SessionContext);
  const [group, setGroup] = useState<ClassView>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    if (user) getClass(id).then((g) => { setGroup(g); setFailure(undefined); }, (e) => setFailure(failureOf(e)));
  }, [id, user?.email]);
  const act: Act = async (run) => {
    setFailure(undefined);
    try {
      const next = await run();
      if (next) setGroup(next);
      return true;
    } catch (e) {
      setFailure(failureOf(e));
      return false;
    }
  };

  if (user === null) return <><h1>Class</h1><p>Sign in to open this class.</p><SignInHere /></>;
  return (
    <>
      <p><a href="#/classes">← Classes</a></p>
      {group && <h1>{group.name}</h1>}
      {failure && <p className="error" role="alert">{failure}</p>}
      {!group && !failure && <p>Loading…</p>}
      {group?.role === "instructor" && <ForInstructor group={group} act={act} />}
      {group?.role === "student" && (
        <>
          <p>Instructor: {group.instructor}</p>
          <h2>Assignments</h2>
          {!group.assignments.length && <p>None yet.</p>}
          <ul className="tasks">{group.assignments.map((a) => <Task key={a.id} group={group} assignment={a} act={act} />)}</ul>
          <button onClick={() => {
            if (window.confirm("Leave this class? What you have submitted stays with the class, and your instructor can still read it. You will need a link to come back."))
              void act(async () => { await leaveClass(id, group.you); window.location.hash = "#/classes"; });
          }}>Leave this class</button>
        </>
      )}
    </>
  );
}
