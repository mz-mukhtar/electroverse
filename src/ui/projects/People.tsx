import { useState } from "react";
import {
  changeRole, inviteBy, leaveProject, removeMember, switchOffInvite, type Member, type ProjectView, type Sharing,
} from "../../core/projects";
import { failureOf, roleName } from "./ProjectsPage";

const ROLES: Member["role"][] = ["editor", "viewer"];
const date = (seconds: number) => new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

/** Who is in the project, and for the owner the links that let others in. */
export function People({ project, onSharing }: { project: ProjectView; onSharing: (sharing: Sharing) => void }) {
  const { id, owner, members, invites, role, you } = project;
  /** Links made since the page was opened. The server keeps only their hashes, so they cannot be shown again. */
  const [links, setLinks] = useState<Partial<Record<Member["role"], string>>>({});
  const [failure, setFailure] = useState<string>();
  const [copied, setCopied] = useState<string>();
  const [busy, setBusy] = useState(false);

  async function act(run: () => Promise<void>) {
    setBusy(true);
    setFailure(undefined);
    setCopied(undefined);
    try {
      await run();
    } catch (e) {
      setFailure(failureOf(e));
    } finally {
      setBusy(false);
    }
  }
  const make = (as: Member["role"]) => act(async () => {
    const { token, ...sharing } = await inviteBy(id, as);
    setLinks((l) => ({ ...l, [as]: `${window.location.origin}${window.location.pathname}#/join/${token}` }));
    onSharing(sharing);
  });

  return (
    <div className="people">
      <ul className="member-list">
        <li><span><strong>{owner || "You"}</strong> <small>owner{role === "owner" && owner ? ", you" : ""}</small></span></li>
        {members.map((m) => (
          <li key={m.id}>
            <span><strong>{m.name}</strong> <small>{m.role}{m.id === you ? ", you" : ""}</small></span>
            {role === "owner" && (
              <>
                <select aria-label={`Role of ${m.name}`} value={m.role} disabled={busy}
                        onChange={(e) => {
                          const to = e.target.value as Member["role"];
                          void act(async () => onSharing(await changeRole(id, m.id, to)));
                        }}>
                  {ROLES.map((r) => <option key={r}>{r}</option>)}
                </select>
                <button disabled={busy} aria-label={`Remove ${m.name}`} onClick={() => {
                  if (window.confirm(`Remove ${m.name} from this project? What they made stays. The invite links are switched off as well.`))
                    void act(async () => {
                      onSharing(await removeMember(id, m.id));
                      setLinks({});
                    });
                }}>Remove</button>
              </>
            )}
            {m.id === you && (
              <button disabled={busy} onClick={() => {
                if (window.confirm("Leave this project? You will need a new link to come back."))
                  void act(async () => {
                    await leaveProject(id, you);
                    window.location.hash = "#/projects";
                  });
              }}>Leave</button>
            )}
          </li>
        ))}
      </ul>

      {role === "owner" && (
        <>
          <h3>Invite by link</h3>
          <p><small>Anyone with an account who opens the link can join, for 7 days or until you switch it off. No email is sent: pass the link on yourself.</small></p>
          {ROLES.map((r) => {
            const on = invites.find((i) => i.role === r);
            const link = on && links[r];
            return (
              <section key={r} className="invite" aria-label={`Link for ${r}s`}>
                <strong>For {r}s</strong>
                <small>{r === "editor" ? "They can change the board." : "They can look, run and comment."}</small>
                {link && (
                  <span className="made">
                    <input readOnly value={link} aria-label={`Invite link for ${r}s`} onFocus={(e) => e.target.select()} />
                    <button onClick={() => navigator.clipboard.writeText(link).then(
                      () => setCopied(r), () => setFailure("The link could not be copied. Select it and copy it yourself."))}>Copy</button>
                    <span role="status">{copied === r ? "Copied" : ""}</span>
                  </span>
                )}
                {on && <small>On until {date(on.expires_at)}.{!link && " A link is shown only when it is made: make a new one if you have lost it."}</small>}
                <span>
                  <button disabled={busy} onClick={() => void make(r)}>{on ? "Replace with a new link" : "Make a link"}</button>{" "}
                  {on && <button disabled={busy} onClick={() => void act(async () => onSharing(await switchOffInvite(id, r)))}>Switch off</button>}
                </span>
              </section>
            );
          })}
        </>
      )}
      {role !== "owner" && <p><small>You are {roleName(role)}. {owner} can change that.</small></p>}
      {failure && <p className="error" role="alert">{failure}</p>}
    </div>
  );
}
