import { useContext, useEffect, useState, type FormEvent } from "react";
import { createClass, joinClass, listClasses, lookAtClass, type Attended, type Taught } from "../../core/classes";
import { SessionContext } from "../session";
import { SignInHere } from "../projects/Dialog";
import { failureOf } from "../projects/ProjectsPage";
import "../projects/projects.css";
import "./classes.css";

const counted = (n: number, what: string) => `${n} ${what}${n === 1 ? "" : "s"}`;

/** The classes someone teaches and attends. */
export function ClassesPage() {
  const { user } = useContext(SessionContext);
  const [found, setFound] = useState<{ teaching: Taught[]; attending: Attended[] }>();
  const [failure, setFailure] = useState<string>();
  useEffect(() => {
    if (user) listClasses().then(setFound, (e) => setFailure(failureOf(e)));
  }, [user?.email]);

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      window.location.hash = `#/classes/${(await createClass(String(new FormData(event.currentTarget).get("name") ?? ""))).id}`;
    } catch (e) {
      setFailure(failureOf(e));
    }
  }

  if (user === undefined) return <p>Loading…</p>;
  if (!user) return <><h1>Classes</h1><p>Sign in to see your classes.</p><SignInHere /></>;
  return (
    <>
      <h1>Classes</h1>
      {failure && <p className="error" role="alert">{failure}</p>}
      {!found && !failure && <p>Loading…</p>}
      {user.instructor && (
        <section aria-label="Classes you teach">
          <h2>You teach</h2>
          <form className="named" onSubmit={create}>
            <label>New class <input name="name" autoComplete="off" required maxLength={80} /></label>
            <button className="run">Create</button>
          </form>
          <ul className="rows">
            {found?.teaching.map((c) => (
              <li key={c.id}><a href={`#/classes/${c.id}`}><span className="what"><strong>{c.name}</strong>
                <span>{counted(c.students, "student")}{c.waiting > 0 && `, ${c.waiting} to review`}</span></span></a></li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label="Classes you are in">
        {user.instructor && <h2>You are a student in</h2>}
        {found?.attending.length === 0 && <p>You are in no class{user.instructor ? " as a student" : ""}. To join one, open the link your instructor gives you.</p>}
        <ul className="rows">
          {found?.attending.map((c) => (
            <li key={c.id}><a href={`#/classes/${c.id}`}><span className="what"><strong>{c.name}</strong><span>Instructor: {c.instructor}</span></span></a></li>
          ))}
        </ul>
      </section>
    </>
  );
}

/** Where the link of a class leads. Opening it joins nothing: that takes the button. */
export function JoinClassPage({ token }: { token: string }) {
  const { user } = useContext(SessionContext);
  const [invitation, setInvitation] = useState<Awaited<ReturnType<typeof lookAtClass>>>();
  const [failure, setFailure] = useState<string>();
  const [waiting, setWaiting] = useState(false);
  const email = user?.email;
  useEffect(() => {
    if (!email) return;
    let current = true;
    setFailure(undefined);
    lookAtClass(token).then((i) => current && setInvitation(i), (e) => current && setFailure(failureOf(e)));
    return () => { current = false; };
  }, [token, email]);

  async function join() {
    setWaiting(true);
    setFailure(undefined);
    try {
      window.location.hash = `#/classes/${(await joinClass(token)).id}`;
    } catch (e) {
      setFailure(failureOf(e));
      setWaiting(false);
    }
  }

  if (user === undefined) return <p>Loading…</p>;
  if (!user) return <><h1>Join a class</h1><p>Someone has invited you to a class. Sign in, or sign up, to see it. You stay on this page.</p><SignInHere /></>;
  return (
    <>
      <h1>Join a class</h1>
      {invitation && (
        <>
          <p><strong>{invitation.class}</strong>, taught by {invitation.instructor}.</p>
          {invitation.member ? <p>You are in it already. <a href={`#/classes/${invitation.member}`}>Open the class</a></p> : (
            <>
              <p>The instructor will see your name, your email ({user.email}) and what you submit, and nothing else. The other students see nothing of you.</p>
              <button className="run" disabled={waiting} onClick={join}>{waiting ? "Joining…" : "Join"}</button>
            </>
          )}
        </>
      )}
      {failure && <p className="error" role="alert">{failure}</p>}
      {!invitation && !failure && <p>Loading…</p>}
    </>
  );
}
