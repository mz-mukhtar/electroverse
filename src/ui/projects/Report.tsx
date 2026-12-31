import { useContext, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { REASON_LIMIT } from "../../core/moderation";
import { SessionContext } from "../session";
import { Dialog, SignInHere } from "./Dialog";
import { failureOf } from "./ProjectsPage";

/** Tells an admin about something. `label` names it for those who do not see it beside the button. */
export function ReportButton({ what, label, send }: { what: string; label?: string; send: (reason: string) => Promise<unknown> }) {
  const { user } = useContext(SessionContext);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"asking" | "sending" | "sent">("asking");
  const [failure, setFailure] = useState<string>();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("sending");
    setFailure(undefined);
    try {
      await send(String(new FormData(event.currentTarget).get("reason") ?? ""));
      setState("sent");
    } catch (e) {
      setFailure(failureOf(e));
      setState("asking");
    }
  }

  return (
    <>
      <button className="link" aria-label={label} onClick={() => setOpen(true)}>Report</button>
      {/* Outside whatever the button is in, which may have styles for forms of its own. */}
      {open && createPortal(
        <Dialog title={user ? `Report ${what}` : "Sign in to report"} onClose={() => setOpen(false)} close={state === "sent" ? "Close" : "Cancel"}>
          {!user ? <SignInHere /> : state === "sent" ? <p role="status">Thank you. An admin will look at it.</p> : (
            <form className="named" onSubmit={submit}>
              <p>An admin sees your name, your reason and what you report.</p>
              <label>What is wrong with it? <input name="reason" required maxLength={REASON_LIMIT} /></label>
              <button className="run" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Report"}</button>
              {failure && <p className="error" role="alert">{failure}</p>}
            </form>
          )}
        </Dialog>, document.body)}
    </>
  );
}
