import { useContext, useEffect, useState } from "react";
import { joinProject, lookAtInvite, type Invitation } from "../../core/projects";
import { SessionContext } from "../session";
import { SignInHere } from "./Dialog";
import { failureOf, roleName } from "./ProjectsPage";
import "./projects.css";

const MAY = { owner: "do everything", editor: "change the board and its documentation", viewer: "open and run it, but not change it" };

/** Where an invite link leads. Opening it joins nothing: that takes the button. */
export function JoinPage({ token }: { token: string }) {
  const { user } = useContext(SessionContext);
  const [invitation, setInvitation] = useState<Invitation>();
  const [failure, setFailure] = useState<string>();
  const [waiting, setWaiting] = useState(false);
  const email = user?.email;

  useEffect(() => {
    if (!email) return;
    let current = true;
    setFailure(undefined);
    lookAtInvite(token).then((found) => current && setInvitation(found), (e) => current && setFailure(failureOf(e)));
    return () => { current = false; };
  }, [token, email]);

  async function join() {
    setWaiting(true);
    setFailure(undefined);
    try {
      window.location.hash = `#/projects/${(await joinProject(token)).id}`;
    } catch (e) {
      setFailure(failureOf(e));
      setWaiting(false);
    }
  }

  if (user === undefined) return <p>Loading…</p>;
  if (!user)
    return (
      <>
        <h1>Join a project</h1>
        <p>Someone has invited you to a project. Sign in, or sign up, to see it. You stay on this page.</p>
        <SignInHere />
      </>
    );
  return (
    <>
      <h1>Join a project</h1>
      {invitation && (
        <>
          <p><strong>{invitation.project}</strong>, a project of {invitation.owner}.</p>
          {invitation.member ? (
            <p>You are in it already, as {roleName(invitation.role)}. <a href={`#/projects/${invitation.member}`}>Open the project</a></p>
          ) : (
            <>
              <p>You would join as {roleName(invitation.role)}: you can {MAY[invitation.role]}. The other members will see your name.</p>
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
